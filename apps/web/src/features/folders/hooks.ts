"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  addFolderGrants,
  createFolder,
  deleteFolder,
  fetchFolderGrants,
  fetchFolderTree,
  removeFolderGrant,
  updateFolder,
} from "./api";
import type { AddFolderGrantsInput, CreateFolderInput, UpdateFolderInput } from "./types";

export const folderKeys = {
  all: ["folders"] as const,
  tree: (courseId?: string) => ["folders", "tree", courseId ?? "all"] as const,
  grants: (folderId: string) => ["folders", "grants", folderId] as const,
};

export const useFolderTree = (courseId?: string, enabled = true) =>
  useQuery({
    queryKey: folderKeys.tree(courseId),
    queryFn: ({ signal }) => fetchFolderTree(courseId, signal),
    enabled,
  });

export const useFolderGrants = (folderId: string, enabled = true) =>
  useQuery({
    queryKey: folderKeys.grants(folderId),
    queryFn: ({ signal }) => fetchFolderGrants(folderId, signal),
    enabled: enabled && folderId.length > 0,
  });

const useFolderMutation = <TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
  successMessage: string,
) => {
  const queryClient = useQueryClient();

  return useMutation<TData, unknown, TVariables>({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: folderKeys.all });
      toast.success(successMessage);
    },
  });
};

export const useCreateFolder = () =>
  useFolderMutation((input: CreateFolderInput) => createFolder(input), "Folder created");

export const useUpdateFolder = () =>
  useFolderMutation(({ id, input }: { id: string; input: UpdateFolderInput }) => updateFolder(id, input), "Folder updated");

export const useDeleteFolder = () =>
  useFolderMutation((id: string) => deleteFolder(id), "Folder deleted");

export const useAddFolderGrants = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ folderId, input }: { folderId: string; input: AddFolderGrantsInput }) =>
      addFolderGrants(folderId, input),
    onSuccess: (data, variables) => {
      void queryClient.invalidateQueries({ queryKey: folderKeys.grants(variables.folderId) });
      void queryClient.invalidateQueries({ queryKey: folderKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
      const batchLabel = variables.input.sessionIds.length === 1 ? "batch" : "batches";
      if (typeof data.appliedResourceCount === "number" && data.appliedResourceCount === 0) {
        toast.info(
          `Folder saved for ${variables.input.sessionIds.length} ${batchLabel}. No files in this folder matched that department.`,
        );
      } else if (typeof data.appliedResourceCount === "number") {
        toast.success(
          `Shared with ${variables.input.sessionIds.length} ${batchLabel} (${data.appliedResourceCount} ${data.appliedResourceCount === 1 ? "file" : "files"} updated)`,
        );
      } else {
        toast.success(`Folder shared with ${variables.input.sessionIds.length} ${batchLabel}`);
      }
    },
  });
};

export const useRemoveFolderGrant = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ folderId, sessionId }: { folderId: string; sessionId: string }) =>
      removeFolderGrant(folderId, sessionId),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: folderKeys.grants(variables.folderId) });
      void queryClient.invalidateQueries({ queryKey: folderKeys.all });
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
      toast.success("Batch removed from folder");
    },
  });
};
