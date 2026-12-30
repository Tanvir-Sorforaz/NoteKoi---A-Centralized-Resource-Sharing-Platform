"use client";

import { AnimatePresence, m } from "motion/react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  UploadCloud,
  X,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/api";
import { motionTokens } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { uploadResource, uploadResourceVersion } from "./api";
import type { ResourceUploadInput } from "./schemas";

export type UploadTaskStatus = "uploading" | "processing" | "success" | "error";

export interface UploadTaskItem {
  id: string;
  title: string;
  fileName: string;
  progress: number; // 0..100
  status: UploadTaskStatus;
  error?: string;
  kind: "new" | "version";
}

interface InternalTask {
  item: UploadTaskItem;
  run: (onProgress: (percent: number) => void) => Promise<void>;
}

interface UploadQueueContextValue {
  tasks: UploadTaskItem[];
  enqueueUpload: (input: ResourceUploadInput & { isProtected?: boolean; folderId?: string }, file: File) => void;
  enqueueVersionUpload: (id: string, title: string, file: File) => void;
  dismissTask: (id: string) => void;
  retryTask: (id: string) => void;
  clearCompleted: () => void;
}

const UploadQueueContext = createContext<UploadQueueContextValue | null>(null);

export function useUploadQueue(): UploadQueueContextValue {
  const ctx = useContext(UploadQueueContext);
  if (!ctx) {
    throw new Error("useUploadQueue must be used within <UploadQueueProvider>");
  }
  return ctx;
}

let seq = 0;
function nextTaskId(): string {
  seq += 1;
  return `upload-${Date.now()}-${seq}`;
}

export function UploadQueueProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [tasks, setTasks] = useState<UploadTaskItem[]>([]);
  const [minimized, setMinimized] = useState(false);
  const runnersRef = useRef(new Map<string, InternalTask["run"]>());

  const patchTask = useCallback((id: string, patch: Partial<UploadTaskItem>) => {
    setTasks((prev) => prev.map((task) => (task.id === id ? { ...task, ...patch } : task)));
  }, []);

  const executeTask = useCallback(
    (id: string, run: InternalTask["run"]) => {
      patchTask(id, { status: "uploading", progress: 2, error: undefined });
      void run((percent) => {
        const clamped = Math.max(2, Math.min(99, Math.round(percent)));
        patchTask(id, {
          progress: clamped,
          status: clamped >= 99 ? "processing" : "uploading",
        });
      })
        .then(() => {
          patchTask(id, { status: "success", progress: 100 });
          void queryClient.invalidateQueries({ queryKey: ["resources"] });
          void queryClient.invalidateQueries({ queryKey: ["folders"] });
        })
        .catch((error) => {
          const message = getErrorMessage(error);
          patchTask(id, { status: "error", error: message });
          toast.error(message);
        });
    },
    [patchTask, queryClient],
  );

  const enqueue = useCallback(
    (
      meta: Pick<UploadTaskItem, "title" | "fileName" | "kind">,
      run: InternalTask["run"],
    ) => {
      const id = nextTaskId();
      const item: UploadTaskItem = {
        id,
        title: meta.title,
        fileName: meta.fileName,
        kind: meta.kind,
        progress: 0,
        status: "uploading",
      };
      runnersRef.current.set(id, run);
      setTasks((prev) => [item, ...prev].slice(0, 8));
      setMinimized(false);
      executeTask(id, run);
    },
    [executeTask],
  );

  const enqueueUpload = useCallback(
    (input: ResourceUploadInput & { isProtected?: boolean; folderId?: string }, file: File) => {
      enqueue(
        {
          title: input.title || file.name,
          fileName: file.name,
          kind: "new",
        },
        async (onProgress) => {
          await uploadResource(input, file, onProgress);
        },
      );
    },
    [enqueue],
  );

  const enqueueVersionUpload = useCallback(
    (resourceId: string, title: string, file: File) => {
      enqueue(
        {
          title: `${title} (new version)`,
          fileName: file.name,
          kind: "version",
        },
        async (onProgress) => {
          await uploadResourceVersion(resourceId, file, onProgress);
        },
      );
    },
    [enqueue],
  );

  const dismissTask = useCallback((id: string) => {
    runnersRef.current.delete(id);
    setTasks((prev) => prev.filter((task) => task.id !== id));
  }, []);

  const retryTask = useCallback(
    (id: string) => {
      const run = runnersRef.current.get(id);
      if (!run) return;
      executeTask(id, run);
    },
    [executeTask],
  );

  const clearCompleted = useCallback(() => {
    setTasks((prev) => {
      const kept = prev.filter((task) => task.status === "uploading" || task.status === "processing");
      for (const removed of prev) {
        if (removed.status === "success" || removed.status === "error") {
          runnersRef.current.delete(removed.id);
        }
      }
      return kept;
    });
  }, []);

  // Warn only if user tries to close the tab mid-upload
  const hasActive = tasks.some((t) => t.status === "uploading" || t.status === "processing");
  useEffect(() => {
    if (!hasActive) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasActive]);

  const value = useMemo<UploadQueueContextValue>(
    () => ({
      tasks,
      enqueueUpload,
      enqueueVersionUpload,
      dismissTask,
      retryTask,
      clearCompleted,
    }),
    [tasks, enqueueUpload, enqueueVersionUpload, dismissTask, retryTask, clearCompleted],
  );

  return (
    <UploadQueueContext.Provider value={value}>
      {children}
      <UploadQueueTray
        tasks={tasks}
        minimized={minimized}
        onToggleMinimized={() => setMinimized((v) => !v)}
        onDismiss={dismissTask}
        onRetry={retryTask}
        onClearCompleted={clearCompleted}
      />
    </UploadQueueContext.Provider>
  );
}

function UploadQueueTray({
  tasks,
  minimized,
  onToggleMinimized,
  onDismiss,
  onRetry,
  onClearCompleted,
}: {
  tasks: UploadTaskItem[];
  minimized: boolean;
  onToggleMinimized: () => void;
  onDismiss: (id: string) => void;
  onRetry: (id: string) => void;
  onClearCompleted: () => void;
}) {
  const activeCount = tasks.filter((t) => t.status === "uploading" || t.status === "processing").length;
  const errorCount = tasks.filter((t) => t.status === "error").length;
  const doneCount = tasks.filter((t) => t.status === "success").length;

  const heading =
    activeCount > 0
      ? `Uploading ${activeCount} ${activeCount === 1 ? "file" : "files"}…`
      : errorCount > 0
        ? `${errorCount} ${errorCount === 1 ? "upload" : "uploads"} failed`
        : `${doneCount} ${doneCount === 1 ? "upload" : "uploads"} complete`;

  return (
    <AnimatePresence>
      {tasks.length > 0 ? (
        <m.aside
          role="region"
          aria-label="Upload status"
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          transition={motionTokens.spring.sheet}
          className="fixed bottom-4 right-4 z-[70] w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)]/95 shadow-[var(--shadow-elevated)] backdrop-blur-xl max-sm:bottom-20"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-c)] px-4 py-3">
            <button
              type="button"
              onClick={onToggleMinimized}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] rounded-lg"
            >
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full",
                  activeCount > 0
                    ? "bg-[var(--primary-c)]/15 text-[var(--primary-c)]"
                    : errorCount > 0
                      ? "bg-[var(--danger-tint)] text-[var(--danger-c)]"
                      : "bg-[var(--app)] text-[var(--success-c)]",
                )}
                aria-hidden="true"
              >
                {activeCount > 0 ? (
                  <UploadCloud className="size-3.5" />
                ) : errorCount > 0 ? (
                  <AlertCircle className="size-3.5" />
                ) : (
                  <CheckCircle2 className="size-3.5" />
                )}
              </span>
              <span className="truncate text-[13.5px] font-semibold text-[var(--ink)]">
                {heading}
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={onToggleMinimized}
                aria-label={minimized ? "Expand uploads" : "Minimize uploads"}
                className="grid size-7 place-items-center rounded-full text-[var(--text-3)] transition-colors hover:bg-[var(--app)] hover:text-[var(--ink)]"
              >
                {minimized ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
              </button>
              {activeCount === 0 ? (
                <button
                  type="button"
                  onClick={onClearCompleted}
                  aria-label="Dismiss upload status"
                  className="grid size-7 place-items-center rounded-full text-[var(--text-3)] transition-colors hover:bg-[var(--app)] hover:text-[var(--ink)]"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Expandable rows */}
          <AnimatePresence initial={false}>
            {!minimized ? (
              <m.ul
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: motionTokens.duration.micro, ease: motionTokens.ease.out }}
                className="max-h-[260px] divide-y divide-[var(--border-c)] overflow-y-auto"
              >
                {tasks.map((task) => {
                  const isWorking = task.status === "uploading" || task.status === "processing";
                  const statusLabel =
                    task.status === "uploading"
                      ? `Uploading ${task.progress}%`
                      : task.status === "processing"
                        ? "Finalizing…"
                        : task.status === "success"
                          ? "Uploaded"
                          : task.error ?? "Upload failed";

                  return (
                    <li key={task.id} className="space-y-2 px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-semibold text-[var(--ink)]">
                            {task.title}
                          </p>
                          <p
                            className={cn(
                              "truncate text-[12px] tnum",
                              task.status === "error"
                                ? "text-[var(--danger-c)]"
                                : task.status === "success"
                                  ? "text-[var(--success-c)]"
                                  : "text-[var(--text-3)]",
                            )}
                          >
                            {statusLabel}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5">
                          {task.status === "error" ? (
                            <button
                              type="button"
                              onClick={() => onRetry(task.id)}
                              aria-label={`Retry ${task.title}`}
                              className="grid size-7 place-items-center rounded-full text-[var(--primary-c)] transition-colors hover:bg-[var(--app)]"
                            >
                              <RotateCcw className="size-3.5" />
                            </button>
                          ) : null}
                          {!isWorking ? (
                            <button
                              type="button"
                              onClick={() => onDismiss(task.id)}
                              aria-label={`Dismiss ${task.title}`}
                              className="grid size-7 place-items-center rounded-full text-[var(--text-3)] transition-colors hover:bg-[var(--app)] hover:text-[var(--ink)]"
                            >
                              <X className="size-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {/* Smooth GPU-composited progress bar */}
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--app)]"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={task.progress}
                        aria-label={`${task.title} upload progress`}
                      >
                        <div
                          className={cn(
                            "h-full w-full origin-left rounded-full transition-transform duration-150 ease-out",
                            task.status === "error"
                              ? "bg-[var(--danger-c)]"
                              : task.status === "success"
                                ? "bg-[var(--success-c)]"
                                : "bg-[var(--primary-c)]",
                          )}
                          style={{ transform: `scaleX(${Math.max(0.03, task.progress / 100)})` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </m.ul>
            ) : null}
          </AnimatePresence>
        </m.aside>
      ) : null}
    </AnimatePresence>
  );
}
