export interface FolderTreeItem {
  id: string;
  name: string;
  parentId: string | null;
  courseId: string | null;
  depth: number;
  state: "ACTIVE" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
  resourceCount: number;
  childCount: number;
  grantCount?: number;
  children: FolderTreeItem[];
}

export interface CreateFolderInput {
  name: string;
  parentId?: string | null;
  courseId?: string | null;
}

export interface UpdateFolderInput {
  name?: string;
  parentId?: string | null;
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

export interface AddFolderGrantsInput {
  sessionIds: string[];
  applyToExisting?: boolean;
}