import type { FolderState } from "../../../generated/prisma/enums.js";

export interface FolderView {
  id: string;
  name: string;
  parentId: string | null;
  courseId: string | null;
  depth: number;
  state: FolderState;
  createdAt: string;
  updatedAt: string;
  resourceCount: number;
  childCount: number;
  grantCount: number;
  children: FolderView[];
}

export interface FolderGrantView {
  id: string;
  folderId: string;
  sessionId: string;
  sessionName: string;
  departmentId: string;
  departmentName: string;
  collegeId: string;
  grantedAt: string;
}

export interface FolderListResult {
  items: FolderView[];
}