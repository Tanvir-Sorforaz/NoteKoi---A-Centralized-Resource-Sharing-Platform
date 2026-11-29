import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { SemesterDetail, SemesterListItem } from "./semester-types";

export const fetchSemesters = (signal?: AbortSignal): Promise<SemesterListItem[]> => apiGet("/semesters", signal);
export const fetchSemester = (id: string, signal?: AbortSignal): Promise<SemesterDetail> => apiGet(`/semesters/${id}`, signal);
export const createSemesterCategory = (entryId: string, name: string): Promise<unknown> =>
  apiPost(`/catalog/${entryId}/categories`, { name }).then((response) => response.data);
export const renameSemesterCategory = (entryId: string, categoryId: string, name: string): Promise<unknown> =>
  apiPatch(`/catalog/${entryId}/categories/${categoryId}`, { name });
export const removeSemesterCategory = (entryId: string, categoryId: string): Promise<unknown> =>
  apiDelete(`/catalog/${entryId}/categories/${categoryId}`);
