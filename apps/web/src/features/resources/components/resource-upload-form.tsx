"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, m } from "motion/react";
import { ChevronDown, FileText, Plus, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/form-field";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { Select } from "@/components/ui/select";
import { useTeacherCourses } from "@/features/academic/hooks";
import { useSemester, useSemesters } from "@/features/academic/semester-hooks";
import { useMe } from "@/features/auth/hooks/use-auth";
import { getErrorMessage } from "@/lib/api";
import { motionTokens } from "@/lib/motion";
import { getSpinePalette } from "@/lib/spine-palette";
import { cn } from "@/lib/utils";
import { formatFileSize, formatResourceType } from "../format";
import { useUploadResource } from "../hooks";
import { resourceUploadSchema, type ResourceUploadInput } from "../schemas";

const FILE_ACCEPT = ".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg";
const FORM_ID = "upload-resource-form";

/** Turn "Algorithms_Midterm-2025.pdf" into "Algorithms Midterm 2025" for zero-friction autofill. */
function titleFromFilename(name: string): string {
  return name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function ResourceUploadForm() {
  const me = useMe();
  const user = me.data;
  const profile = user?.profile;
  const isStudent = profile?.kind === "student";
  const isTeacher = profile?.kind === "teacher";
  const canUpload = Boolean(profile && profile.verificationStatus === "ACTIVE" && (isStudent || isTeacher));
  const semesters = useSemesters(canUpload);
  const teacherCourses = useTeacherCourses(Boolean(canUpload && isTeacher));
  const [selectedSemesterId, setSelectedSemesterId] = useState("");
  const upload = useUploadResource();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [showOptional, setShowOptional] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const canPublishPlatform = user?.roles.some((role) => role.role === "CR" || role.role === "CO_CR") ?? false;
  const activeProfile = canUpload;

  const form = useForm<ResourceUploadInput>({
    resolver: zodResolver(resourceUploadSchema),
    defaultValues: {
      title: "",
      description: "",
      tags: "",
      resourceType: "NOTES",
      courseId: "",
      semesterCourseId: "",
      categoryId: "",
      audience: "COLLEGE",
    },
  });

  const selectedSemester = useSemester(selectedSemesterId);
  const selectedSemesterCourseId = form.watch("semesterCourseId");
  const liveTitle = form.watch("title");
  const liveResourceType = form.watch("resourceType");
  const selectedSemesterCourse = selectedSemester.data?.courses.find((item) => item.id === selectedSemesterCourseId);
  const selectedTeacherCourse = teacherCourses.data?.find((item) => item.id === selectedSemesterCourseId);

  const courseOptions = isTeacher
    ? (teacherCourses.data ?? [])
        .filter((item) => item.semesterId === selectedSemesterId)
        .map((item) => ({ id: item.id, courseId: item.courseId, name: item.courseName }))
    : (selectedSemester.data?.courses ?? []).map((item) => ({
        id: item.id,
        courseId: item.courseId,
        name: item.name,
      }));

  const selectedCourseIndex = courseOptions.findIndex((item) => item.id === selectedSemesterCourseId);
  const selectedCourseName = courseOptions.find((item) => item.id === selectedSemesterCourseId)?.name ?? "";
  const coverPalette =
    selectedCourseIndex >= 0
      ? getSpinePalette(selectedCourseIndex)
      : { bg: "#1B6B52", fg: "#FFFFFF" };

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("semesterId");
    const initial = semesters.data?.find((item) => item.id === requested) ?? semesters.data?.[0];
    if (initial && !selectedSemesterId) setSelectedSemesterId(initial.id);
  }, [selectedSemesterId, semesters.data]);

  useEffect(() => {
    form.setValue("courseId", selectedSemesterCourse?.courseId ?? "");
  }, [form, selectedSemesterCourse]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedCourseId = params.get("semesterCourseId");
    const requestedCategoryId = params.get("categoryId");
    const availableRequestedCourse = isTeacher
      ? teacherCourses.data?.some((course) => course.id === requestedCourseId)
      : selectedSemester.data?.courses.some((course) => course.id === requestedCourseId);
    if (requestedCourseId && availableRequestedCourse) {
      form.setValue("semesterCourseId", requestedCourseId);
      if (requestedCategoryId) form.setValue("categoryId", requestedCategoryId);
    }
  }, [form, isTeacher, selectedSemester.data, teacherCourses.data]);

  useEffect(() => {
    form.setValue(
      "courseId",
      isTeacher ? (selectedTeacherCourse?.courseId ?? "") : (selectedSemesterCourse?.courseId ?? ""),
    );
  }, [form, isTeacher, selectedSemesterCourse, selectedTeacherCourse]);

  useEffect(() => {
    if (isTeacher) form.setValue("audience", "PRIVATE");
    else if (isStudent) form.setValue("audience", "COLLEGE");
  }, [form.setValue, isStudent, isTeacher]);

  const applySelectedFile = (next: File | null) => {
    setFile(next);
    if (next && !form.getValues("title").trim()) {
      form.setValue("title", titleFromFilename(next.name), { shouldValidate: true });
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) applySelectedFile(dropped);
  };

  const clearFile = () => {
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const onSubmit = form.handleSubmit(async (input) => {
    if (!activeProfile) return;
    if (!file) {
      toast.error("Choose a file to upload");
      return;
    }
    if (!isTeacher && !input.categoryId) {
      form.setError("categoryId", { type: "manual", message: "Choose a category" });
      return;
    }

    setIsSubmitting(true);
    try {
      await upload.mutateAsync({ input, file });
      form.reset({
        title: "",
        description: "",
        tags: "",
        resourceType: "NOTES",
        courseId: "",
        semesterCourseId: "",
        categoryId: "",
        audience: isTeacher ? "PRIVATE" : "COLLEGE",
      });
      setShowOptional(false);
      clearFile();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  });

  if (!user) return null;

  if (!isStudent && !isTeacher) {
    return (
      <Alert variant="warning">
        <AlertTitle>Upload profile required</AlertTitle>
        <AlertDescription>Resource uploads require an active student or teacher profile.</AlertDescription>
      </Alert>
    );
  }

  if (!activeProfile) {
    return (
      <Alert variant={profile?.verificationStatus === "REJECTED" ? "destructive" : "warning"}>
        <AlertTitle>Profile verification required</AlertTitle>
        <AlertDescription>
          {profile?.verificationStatus === "REJECTED"
            ? (profile.rejectedReason ?? "Contact your college administrator for details.")
            : isTeacher
              ? "Your college Sub Admin must verify your profile before you can upload."
              : "Your class representative must verify your profile before you can upload."}
        </AlertDescription>
      </Alert>
    );
  }

  const scopeLabel = isStudent
    ? `${profile.department.name} · ${profile.session.name}`
    : `${profile.college.name} · ${profile.departments.map((department) => department.name).join(", ")}`;

  const busy = isSubmitting || upload.isPending || semesters.isPending || selectedSemester.isPending;

  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-5">
      <PageHeader title="Upload a resource" description={scopeLabel} />

      {semesters.isPending ? <LoadingState label="Loading semesters…" /> : null}
      {semesters.isError ? (
        <ErrorState
          title="Could not load semesters"
          description={semesters.error instanceof Error ? semesters.error.message : undefined}
          onRetry={() => void semesters.refetch()}
        />
      ) : null}
      {semesters.data?.length === 0 ? (
        <EmptyState
          title="No semesters available"
          description="Ask your class representative to create a semester."
        />
      ) : null}

      {semesters.data && semesters.data.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_270px]">
          {/* Single calm upload composer panel — fits on one screen with zero paperwork fatigue */}
          <Panel className="p-6">
            <form id={FORM_ID} className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
              {/* Drop zone (collapses into a sleek single-line bar once a file is picked) */}
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={cn(
                  "rounded-[16px] border-2 border-dashed transition-colors",
                  dragActive
                    ? "border-[var(--primary-c)] bg-[var(--primary-tint)]"
                    : "border-[var(--dashed)] bg-[var(--primary-tint)]/35",
                  file ? "px-4 py-3.5" : "px-6 py-8 text-center",
                )}
              >
                <input
                  ref={fileInput}
                  id="resource-file"
                  type="file"
                  accept={FILE_ACCEPT}
                  onChange={(event) => applySelectedFile(event.currentTarget.files?.[0] ?? null)}
                  className="sr-only"
                />

                {file ? (
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-[10px] border border-[var(--control)] bg-[var(--panel)] text-[var(--primary-c)]">
                      <FileText className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-semibold text-[var(--ink)]">{file.name}</p>
                      <p className="text-[13px] text-[var(--text-3)] tnum">{formatFileSize(file.size)}</p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => fileInput.current?.click()}
                    >
                      Replace
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove selected file"
                      className="text-[var(--text-3)] hover:bg-[var(--danger-tint)] hover:text-[var(--alert)]"
                      onClick={clearFile}
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2.5">
                    <Upload className="size-5 text-[var(--primary-c)]" aria-hidden="true" />
                    <p className="text-[15px] font-semibold text-[var(--ink)]">
                      Drop your file here, or{" "}
                      <button
                        type="button"
                        onClick={() => fileInput.current?.click()}
                        className="text-[var(--primary-c)] underline underline-offset-4 hover:opacity-80"
                      >
                        browse
                      </button>
                    </p>
                    <p className="text-[13px] text-[var(--text-3)]">
                      PDF, Word, PowerPoint, or image · title auto-fills from filename
                    </p>
                  </div>
                )}
              </div>

              {/* Title */}
              <FormField id="resource-title" label="Title" error={form.formState.errors.title?.message}>
                <Input
                  id="resource-title"
                  autoComplete="off"
                  placeholder="e.g. Algorithms midterm 2025"
                  {...form.register("title")}
                />
              </FormField>

              {/* Essential destination fields in one balanced grid */}
              <div className={cn("grid grid-cols-1 gap-4", isTeacher ? "sm:grid-cols-2" : "sm:grid-cols-3")}>
                <FormField id="resource-semester" label="Semester">
                  <Select
                    id="resource-semester"
                    value={selectedSemesterId}
                    onChange={(event) => {
                      setSelectedSemesterId(event.target.value);
                      form.setValue("semesterCourseId", "");
                      form.setValue("categoryId", "");
                      form.setValue("courseId", "");
                    }}
                  >
                    <option value="">Choose</option>
                    {semesters.data.map((semester) => (
                      <option key={semester.id} value={semester.id}>
                        {semester.name}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="resource-course" label="Course" error={form.formState.errors.semesterCourseId?.message}>
                  <Select
                    id="resource-course"
                    {...form.register("semesterCourseId", {
                      onChange: () => {
                        form.setValue("categoryId", "");
                      },
                    })}
                    disabled={!selectedSemesterId || selectedSemester.isPending || (isTeacher && teacherCourses.isPending)}
                  >
                    <option value="">Choose</option>
                    {courseOptions.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.name}
                      </option>
                    ))}
                  </Select>
                </FormField>

                {!isTeacher ? (
                  <FormField id="resource-category" label="Category" error={form.formState.errors.categoryId?.message}>
                    <Select
                      id="resource-category"
                      {...form.register("categoryId")}
                      disabled={!selectedSemesterCourseId}
                    >
                      <option value="">Choose</option>
                      {selectedSemesterCourse?.categories
                        .filter((category) => !category.isSystem && category.id !== null)
                        .map((category) => (
                          <option key={category.id} value={category.id!}>
                            {category.name}
                          </option>
                        ))}
                    </Select>
                  </FormField>
                ) : null}
              </div>

              {/* Type + Audience row */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="resource-type" label="Resource type" error={form.formState.errors.resourceType?.message}>
                  <Select id="resource-type" {...form.register("resourceType")}>
                    <option value="NOTES">Notes</option>
                    <option value="SLIDES">Slides</option>
                    <option value="ASSIGNMENT">Assignment</option>
                    <option value="QUESTION_BANK">Question bank</option>
                    <option value="BOOK">Book</option>
                    <option value="OTHER">Other</option>
                  </Select>
                </FormField>

                <FormField id="resource-audience" label="Audience" error={form.formState.errors.audience?.message}>
                  <Select id="resource-audience" {...form.register("audience")}>
                    {isTeacher ? (
                      <option value="PRIVATE">Private</option>
                    ) : (
                      <option value="COLLEGE">My college</option>
                    )}
                    {canPublishPlatform ? <option value="PLATFORM">Everyone</option> : null}
                  </Select>
                </FormField>
              </div>

              {/* Progressive disclosure for optional fields — keeps the default flow effortless */}
              <div className="border-t border-[var(--border-c)] pt-4">
                <button
                  type="button"
                  aria-expanded={showOptional}
                  onClick={() => setShowOptional((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--primary-c)] hover:opacity-80"
                >
                  {showOptional ? (
                    <ChevronDown className="size-4" aria-hidden="true" />
                  ) : (
                    <Plus className="size-4" aria-hidden="true" />
                  )}
                  <span>{showOptional ? "Hide description & tags" : "Add description or tags"}</span>
                </button>

                <AnimatePresence initial={false}>
                  {showOptional ? (
                    <m.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
                      className="mt-4 flex flex-col gap-4"
                    >
                      <FormField
                        id="resource-description"
                        label="Description"
                        error={form.formState.errors.description?.message}
                      >
                        <textarea
                          id="resource-description"
                          rows={3}
                          placeholder="Add a short note about what this file covers."
                          className="flex w-full rounded-[16px] border border-[var(--control)] bg-[var(--app)] px-4 py-3 text-[14px] text-[var(--ink)] placeholder:text-[var(--text-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--panel)]"
                          {...form.register("description")}
                        />
                      </FormField>

                      <FormField
                        id="resource-tags"
                        label="Tags"
                        hint="Comma-separated"
                        error={form.formState.errors.tags?.message}
                      >
                        <Input id="resource-tags" placeholder="midterm, week-4" {...form.register("tags")} />
                      </FormField>
                    </m.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </form>
          </Panel>

          {/* Compact sticky live book cover preview + primary submit */}
          <aside className="lg:sticky lg:top-[84px]">
            <Panel className="flex flex-col items-center gap-4 p-6 text-center">
              <h2 className="font-display text-[17px] font-bold text-[var(--ink)]">
                Live preview
              </h2>

              <div
                className="relative flex aspect-[3/4] w-[172px] flex-col justify-between overflow-hidden rounded-l-[5px] rounded-r-[12px] border-l-[6px] border-black/20 p-5 text-left transition-colors duration-200"
                style={{
                  backgroundColor: coverPalette.bg,
                  color: coverPalette.fg,
                }}
                aria-label="Live preview of your uploaded resource"
              >
                <p className="font-display text-[19px] font-extrabold leading-[1.15] tracking-[-0.02em] break-words line-clamp-4">
                  {liveTitle?.trim() || "Your title here"}
                </p>

                <div className="text-[13px] font-semibold leading-snug opacity-95">
                  <p className="truncate">{selectedCourseName || "Course"}</p>
                  <p className="opacity-85">{formatResourceType(liveResourceType)}</p>
                </div>
              </div>

              <Button type="submit" form={FORM_ID} disabled={busy} className="w-full">
                {isSubmitting ? "Uploading…" : "Upload resource"}
              </Button>
            </Panel>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
