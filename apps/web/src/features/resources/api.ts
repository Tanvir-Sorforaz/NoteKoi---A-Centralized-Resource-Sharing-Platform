import { env } from "@/lib/env";
import { apiDelete, apiGet, apiPatch, apiPost, apiRequest, ApiError, toQueryString } from "@/lib/api";
import type { PublishAudience, ResourceMetadataInput, ResourceUploadInput } from "./schemas";
import type {
  ResourceDetail,
  ResourceAudience,
  ResourceListItem,
  ResourceListFilters,
  ResourceListResult,
  ResourceState,
  ResourceUploadResult,
  ResourceVersionUploadResult,
  UploadTokenResult,
} from "./types";

const PROXY_BODY_LIMIT_BYTES = 4.5 * 1024 * 1024;

interface InitUploadResponseData {
  mode: "DIRECT_DRIVE" | "MULTIPART_FALLBACK";
  uploadSessionId: string;
  sessionUri?: string;
}

const sendFileForm = async <T>(
  path: string,
  form: FormData,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<T> => {
  const sendWithXhr = (url: string, headers?: Record<string, string>, withCredentials = true): Promise<T> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url);
      xhr.withCredentials = withCredentials;
      if (headers) {
        for (const [k, v] of Object.entries(headers)) {
          xhr.setRequestHeader(k, v);
        }
      }
      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        };
      }
      xhr.onload = () => {
        try {
          const body = JSON.parse(xhr.responseText || "{}") as {
            success?: boolean;
            message?: string;
            code?: string;
            data?: T;
          };
          if (xhr.status >= 200 && xhr.status < 300 && body.success !== false && body.data !== undefined) {
            resolve(body.data);
          } else {
            reject(new ApiError(xhr.status, body.message ?? `Upload failed (${xhr.status})`, body.code));
          }
        } catch {
          reject(new ApiError(xhr.status, `Upload failed (${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new ApiError(0, "Network error during upload"));
      xhr.send(form);
    });

  if (env.uploadApiBaseUrl) {
    const { data: uploadToken } = await apiPost<UploadTokenResult>("/auth/upload-token", {});
    return sendWithXhr(
      `${env.uploadApiBaseUrl}${path}`,
      { Authorization: `Bearer ${uploadToken.token}` },
      false,
    );
  }

  if (file.size > PROXY_BODY_LIMIT_BYTES) {
    throw new ApiError(
      0,
      "This file is too large for the web proxy. Configure NEXT_PUBLIC_UPLOAD_API_URL for direct uploads.",
      "DIRECT_UPLOAD_URL_REQUIRED",
    );
  }

  return sendWithXhr(`${env.apiBaseUrl}${path}`, undefined, true);
};

const directUploadToDrive = async (
  sessionUri: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", sessionUri);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
    }

    xhr.onload = () => {
      if (xhr.status === 200 || xhr.status === 201) {
        try {
          const res = JSON.parse(xhr.responseText) as { id?: string };
          if (res.id) resolve(res.id);
          else reject(new ApiError(xhr.status, "Drive upload response missing file ID"));
        } catch {
          reject(new ApiError(xhr.status, "Invalid Drive response JSON"));
        }
      } else {
        reject(new ApiError(xhr.status, `Drive upload failed: ${xhr.statusText}`));
      }
    };

    xhr.onerror = () => reject(new ApiError(0, "Network error during Drive upload"));
    xhr.send(file);
  });
};

export const uploadResource = async (
  input: ResourceUploadInput & { isProtected?: boolean; folderId?: string },
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ResourceUploadResult> => {
  const mimeType = file.type || "application/octet-stream";
  const { data: initData } = await apiPost<InitUploadResponseData>("/resources/uploads/init", {
    fileName: file.name,
    mimeType,
    sizeBytes: file.size,
    isProtected: Boolean(input.isProtected),
  });

  if (initData.mode === "DIRECT_DRIVE" && initData.sessionUri) {
    const driveFileId = await directUploadToDrive(initData.sessionUri, file, onProgress);
    const parsedTags = input.tags
      ? input.tags.split(",").map((t) => t.trim()).filter((t) => t.length > 0)
      : undefined;

    const { data: completed } = await apiPost<ResourceUploadResult>("/resources/uploads/complete", {
      uploadSessionId: initData.uploadSessionId,
      driveFileId,
      title: input.title,
      resourceType: input.resourceType,
      courseId: input.courseId,
      semesterCourseId: input.semesterCourseId,
      categoryId: input.categoryId,
      audience: input.audience,
      description: input.description,
      tags: parsedTags,
      isProtected: input.isProtected,
      ...(input.folderId ? { folderId: input.folderId } : {}),
    });

    return completed;
  }

  const form = new FormData();
  form.set("title", input.title);
  form.set("resourceType", input.resourceType);
  form.set("courseId", input.courseId);
  if (input.semesterCourseId) form.set("semesterCourseId", input.semesterCourseId);
  if (input.categoryId) form.set("categoryId", input.categoryId);
  form.set("audience", input.audience);
  if (input.description) form.set("description", input.description);
  if (input.tags) form.set("tags", input.tags);
  if (input.folderId) form.set("folderId", input.folderId);
  form.set("file", file);

  return sendFileForm<ResourceUploadResult>("/resources", form, file, onProgress);
};

export const fetchMyResourcesPage = async (
  params: { state?: ResourceState; folderId?: string; page: number; pageSize: number },
  signal?: AbortSignal,
): Promise<ResourceListResult> => {
  const response = await apiRequest<ResourceListItem[]>(`/resources/mine${toQueryString(params)}`, { signal });
  const metaNumber = (key: string, fallback: number): number =>
    typeof response.meta[key] === "number" ? (response.meta[key] as number) : fallback;
  return {
    items: response.data,
    page: metaNumber("page", params.page),
    pageSize: metaNumber("pageSize", params.pageSize),
    total: metaNumber("total", response.data.length),
    totalPages: metaNumber("totalPages", response.data.length > 0 ? 1 : 0),
  };
};

/**
 * Fetches all matching own uploads across pages (capped safely at 10 pages / 500 items)
 * so flat views (`My files`, `Published`, `My uploads`, folder lists) never silently truncate at 50.
 */
export const fetchMyResources = async (state?: ResourceState, folderId?: string): Promise<ResourceListItem[]> => {
  const pageSize = 50;
  const maxPages = 10;
  const first = await fetchMyResourcesPage({ state, folderId, page: 1, pageSize });
  if (first.totalPages <= 1) return first.items;

  const all: ResourceListItem[] = [...first.items];
  const lastPage = Math.min(first.totalPages, maxPages);
  const rest = await Promise.all(
    Array.from({ length: lastPage - 1 }, (_, idx) =>
      fetchMyResourcesPage({ state, folderId, page: idx + 2, pageSize }),
    ),
  );
  for (const pageResult of rest) {
    all.push(...pageResult.items);
  }
  return all;
};

export const deleteResourceAsCr = (id: string): Promise<ResourceDetail> => apiDelete<ResourceDetail>(`/resources/${id}`);

export const fetchResourceList = async (
  filters: ResourceListFilters,
  signal?: AbortSignal,
): Promise<ResourceListResult> => {
  const response = await apiRequest<ResourceListItem[]>(`/resources${toQueryString(filters)}`, { signal });
  const metaNumber = (key: string, fallback: number): number =>
    typeof response.meta[key] === "number" ? (response.meta[key] as number) : fallback;
  return {
    items: response.data,
    page: metaNumber("page", filters.page),
    pageSize: metaNumber("pageSize", filters.pageSize),
    total: metaNumber("total", response.data.length),
    totalPages: metaNumber("totalPages", response.data.length > 0 ? 1 : 0),
  };
};

export const fetchTeacherPlatformResources = async (
  filters: ResourceListFilters,
  signal?: AbortSignal,
): Promise<ResourceListResult> => {
  const response = await apiRequest<ResourceListItem[]>(`/resources/platform${toQueryString(filters)}`, { signal });
  const metaNumber = (key: string, fallback: number): number =>
    typeof response.meta[key] === "number" ? (response.meta[key] as number) : fallback;
  return {
    items: response.data,
    page: metaNumber("page", filters.page),
    pageSize: metaNumber("pageSize", filters.pageSize),
    total: metaNumber("total", response.data.length),
    totalPages: metaNumber("totalPages", response.data.length > 0 ? 1 : 0),
  };
};
export const fetchResourceDetail = (id: string, signal?: AbortSignal): Promise<ResourceDetail> =>
  apiGet<ResourceDetail>(`/resources/${id}`, signal);

export const updateResourceMetadata = (id: string, input: ResourceMetadataInput): Promise<ResourceDetail> =>
  apiPatch<ResourceDetail>(`/resources/${id}`, input);

export const moveResourceToFolder = (id: string, folderId: string | null): Promise<ResourceDetail> =>
  apiPatch<ResourceDetail>(`/resources/${id}`, { folderId });

export const uploadResourceVersion = async (
  id: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<ResourceVersionUploadResult> => {
  const mimeType = file.type || "application/octet-stream";
  const { data: initData } = await apiPost<InitUploadResponseData>("/resources/uploads/init", {
    fileName: file.name,
    mimeType,
    sizeBytes: file.size,
    resourceId: id,
  });

  if (initData.mode === "DIRECT_DRIVE" && initData.sessionUri) {
    const driveFileId = await directUploadToDrive(initData.sessionUri, file, onProgress);

    const { data: completed } = await apiPost<ResourceVersionUploadResult>("/resources/uploads/complete", {
      uploadSessionId: initData.uploadSessionId,
      driveFileId,
    });

    return completed;
  }

  const form = new FormData();
  form.set("file", file);

  return sendFileForm<ResourceVersionUploadResult>(`/resources/${id}/versions`, form, file, onProgress);
};

export interface SaveResourceSharingInput {
  resourceId: string;
  currentAudience: ResourceAudience;
  targetAudience: PublishAudience;
  existingSessionIds: string[];
  selectedSessionIds: string[];
}

export const publishResource = async (
  id: string,
  audience: Exclude<PublishAudience, "PRIVATE">,
  sessionIds?: string[],
): Promise<ResourceDetail> =>
  (await apiPost<ResourceDetail>(`/resources/${id}/publish`, { audience, ...(sessionIds ? { sessionIds } : {}) })).data;

export const changeResourceVisibility = async (
  id: string,
  audience: "PRIVATE" | "COLLEGE" | "PERMITTED" | "PLATFORM",
  sessionIds?: string[],
  reason?: string,
): Promise<ResourceDetail> => apiPatch<ResourceDetail>(`/resources/${id}/visibility`, { audience, ...(sessionIds ? { sessionIds } : {}), ...(reason ? { reason } : {}) });

export const addResourceGrants = async (id: string, sessionIds: string[]): Promise<ResourceDetail> =>
  (await apiPost<ResourceDetail>(`/resources/${id}/grants`, { sessionIds })).data;

export const shareResources = async (resourceIds: string[], sessionIds: string[]): Promise<ResourceDetail[]> =>
  (await apiPost<ResourceDetail[]>("/resources/share", { resourceIds, sessionIds })).data;

export const revokePlatformResource = async (id: string): Promise<ResourceDetail> =>
  (await apiPost<ResourceDetail>(`/resources/${id}/revoke-platform`, {})).data;

export const deleteTeacherResource = (id: string): Promise<ResourceDetail> =>
  apiDelete<ResourceDetail>(`/resources/${id}`);

export const revokeResourceGrant = (id: string, sessionId: string): Promise<ResourceDetail> =>
  apiDelete<ResourceDetail>(`/resources/${id}/grants/${sessionId}`);

export const saveResourceSharing = async (input: SaveResourceSharingInput): Promise<void> => {
  const selected = [...new Set(input.selectedSessionIds)];
  await changeResourceVisibility(
    input.resourceId,
    input.targetAudience,
    input.targetAudience === "PERMITTED" ? selected : undefined,
  );
};
