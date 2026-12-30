import { apiDelete, apiGet, apiPatch, apiPost, toQueryString } from "@/lib/api";
import type {
  AddFolderGrantsInput,
  CreateFolderInput,
  FolderGrantView,
  FolderTreeItem,
  UpdateFolderInput,
} from "./types";

export const fetchFolderTree = (courseId?: string, signal?: AbortSignal): Promise<FolderTreeItem[]> =>
  apiGet<FolderTreeItem[]>(`/folders${toQueryString({ courseId })}`, signal);

export const createFolder = async (input: CreateFolderInput): Promise<FolderTreeItem> =>
  (await apiPost<FolderTreeItem>("/folders", input)).data;

export const updateFolder = (id: string, input: UpdateFolderInput): Promise<FolderTreeItem> =>
  apiPatch<FolderTreeItem>(`/folders/${id}`, input);

export const deleteFolder = (id: string): Promise<{ id: string; deleted: true }> =>
  apiDelete<{ id: string; deleted: true }>(`/folders/${id}`);

export const fetchFolderGrants = (folderId: string, signal?: AbortSignal): Promise<FolderGrantView[]> =>
  apiGet<FolderGrantView[]>(`/folders/${encodeURIComponent(folderId)}/grants`, signal);

export const addFolderGrants = async (
  folderId: string,
  input: AddFolderGrantsInput,
): Promise<{ grants: FolderGrantView[]; appliedResourceCount?: number }> => {
  const response = await apiPost<FolderGrantView[]>(
    `/folders/${encodeURIComponent(folderId)}/grants`,
    { sessionIds: input.sessionIds, applyToExisting: input.applyToExisting ?? true },
  );
  const applied =
    typeof response.meta?.appliedResourceCount === "number"
      ? (response.meta.appliedResourceCount as number)
      : undefined;
  return { grants: response.data, appliedResourceCount: applied };
};

export const removeFolderGrant = (
  folderId: string,
  sessionId: string,
): Promise<{ folderId: string; sessionId: string; removed: boolean }> =>
  apiDelete<{ folderId: string; sessionId: string; removed: boolean }>(
    `/folders/${encodeURIComponent(folderId)}/grants/${encodeURIComponent(sessionId)}`,
  );
