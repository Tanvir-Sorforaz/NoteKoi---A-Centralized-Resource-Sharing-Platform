"use client";

import { Loader2, MoreHorizontal, Plus, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api";
import { useCourseList, useCreateCatalogEntry, useCatalogEntries, useDepartmentList, useFixedSemesters, useRemoveCatalogEntry, useRenameCatalogEntry } from "../hooks";
import type { CatalogEntryView } from "../types";
import styles from "./catalog-admin.module.css";

const CREATE_COURSE = "__create_course__";
const DIVIDER = "__divider__";
const removeReason = (count: number) => `Only an empty course can be removed. This one has ${count} files: delete them first.`;

export function CatalogAdmin() {
  const [semesterId, setSemesterId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [courseChoice, setCourseChoice] = useState("");
  const [newCourseName, setNewCourseName] = useState("");
  const [addError, setAddError] = useState("");
  const [renameTarget, setRenameTarget] = useState<CatalogEntryView | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");
  const [removeTarget, setRemoveTarget] = useState<CatalogEntryView | null>(null);
  const [removeError, setRemoveError] = useState("");

  const semesters = useFixedSemesters();
  const departments = useDepartmentList({ status: "all" });
  const entries = useCatalogEntries(semesterId, departmentId);
  const courses = useCourseList({ departmentId, status: "active" }, departmentId.length > 0);
  const addCatalogEntry = useCreateCatalogEntry();
  const renameCatalogEntry = useRenameCatalogEntry();
  const removeCatalogEntry = useRemoveCatalogEntry();

  const existingCourseIds = new Set((entries.data ?? []).map((entry) => entry.courseId));
  const unusedCourses = (courses.data ?? []).filter((course) => !existingCourseIds.has(course.id));
  const selectedSemesterName = semesters.data?.find((semester) => semester.id === semesterId)?.name;
  const selectedDepartmentName = departments.data?.find((department) => department.id === departmentId)?.name;
  const selectedCourse = courseChoice === CREATE_COURSE ? null : unusedCourses.find((course) => course.id === courseChoice);
  const canAdd = Boolean(semesterId && departmentId && courseChoice && (courseChoice !== CREATE_COURSE || newCourseName.trim())) && !addCatalogEntry.isPending;

  const openAdd = () => {
    setCourseChoice("");
    setNewCourseName("");
    setAddError("");
    setAddOpen(true);
  };

  const saveNewCourse = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canAdd) return;
    setAddError("");
    try {
      await addCatalogEntry.mutateAsync(courseChoice === CREATE_COURSE
        ? { semesterId, departmentId, newCourseName: newCourseName.trim() }
        : { semesterId, departmentId, courseId: selectedCourse!.id });
      setAddOpen(false);
    } catch (error) {
      setAddError(getErrorMessage(error));
    }
  };

  const openRename = (entry: CatalogEntryView) => {
    setRenameTarget(entry);
    setRenameValue(entry.courseName);
    setRenameError("");
  };

  const saveRename = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    setRenameError("");
    try {
      await renameCatalogEntry.mutateAsync({ entryId: renameTarget.id, name: renameValue.trim() });
      setRenameTarget(null);
    } catch (error) {
      setRenameError(getErrorMessage(error));
    }
  };

  const confirmRemove = async () => {
    if (!removeTarget) return;
    setRemoveError("");
    try {
      await removeCatalogEntry.mutateAsync(removeTarget.id);
      setRemoveTarget(null);
    } catch (error) {
      setRemoveError(getErrorMessage(error));
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <PageHeader title="Courses" />
        <Button type="button" onClick={openAdd} disabled={!semesterId || !departmentId}><Plus aria-hidden="true" /> Add course</Button>
      </div>

      <div className={`${styles.toolbar} ${styles.filterCard}`}>
        <label className={styles.filter}>
          <span>Semester <span className={styles.required}>*</span></span>
          <Select aria-label="Filter by semester" value={semesterId} onChange={(event) => setSemesterId(event.target.value)}>
            <option value="">Select a semester</option>
            {semesters.data?.map((semester) => <option key={semester.id} value={semester.id}>{semester.name}</option>)}
          </Select>
        </label>
        <label className={styles.filter}>
          <span>Department <span className={styles.required}>*</span></span>
          <Select aria-label="Filter by department" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
            <option value="">Select a department</option>
            {departments.data?.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
          </Select>
        </label>
        <p className={styles.filterNote}>Both are required. These courses appear for every college&apos;s students and teachers in that department.</p>
      </div>

      {!semesterId || !departmentId ? <EmptyState title="Select a semester and department" /> : null}
      {entries.isPending && semesterId && departmentId ? <LoadingState label="Loading courses…" /> : null}
      {entries.isError ? <ErrorState title="Could not load courses" description={getErrorMessage(entries.error)} onRetry={() => void entries.refetch()} /> : null}
      {entries.data && entries.data.length === 0 && semesterId && departmentId ? <EmptyState title="No courses in this semester and department" /> : null}

      {entries.data && entries.data.length > 0 ? (
        <>
        <div className={styles.table} role="table" aria-label="Semester course catalog">
          <div className={styles.tableHead} role="row">
            <span role="columnheader">Course</span>
            <span role="columnheader">Teachers</span>
            <span role="columnheader">Files</span>
            <span role="columnheader">Actions</span>
          </div>
          {entries.data.map((entry) => (
            <div className={styles.tableRow} role="row" key={entry.id}>
              <span className={styles.courseName} role="cell">{entry.courseName}</span>
              <span className={styles.teachers} role="cell">{entry.teacherNames.length ? entry.teacherNames.map((name) => <span className={styles.teacherChip} key={name}>{name}</span>) : <span className={styles.muted}>No teacher yet</span>}</span>
              <span className={styles.fileCount} role="cell">{entry.fileCount > 0 ? <span className={styles.neutralChip}>{entry.fileCount} files</span> : <span className={styles.successChip}>Empty</span>}</span>
              <span className={styles.actions} role="cell">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" className={styles.moreButton} aria-label={`Actions for ${entry.courseName}`} title="Course actions">
                      <MoreHorizontal aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => openRename(entry)}>Rename</DropdownMenuItem>
                    <DropdownMenuItem className="danger-action" disabled={entry.fileCount > 0} title={entry.fileCount > 0 ? removeReason(entry.fileCount) : undefined} onSelect={() => setRemoveTarget(entry)}>
                      <span>Remove</span>
                      {entry.fileCount > 0 ? <small>{removeReason(entry.fileCount)}</small> : null}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </span>
            </div>
          ))}
        </div>
        <div className={styles.mobileCards}>
          {entries.data.map((entry) => <article className={styles.mobileCard} key={entry.id}>
            <div className={styles.mobileCourseHeader}><h2>{entry.courseName}</h2><DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" aria-label={`Actions for ${entry.courseName}`}><MoreHorizontal aria-hidden="true" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => openRename(entry)}>Rename</DropdownMenuItem><DropdownMenuItem className="danger-action" disabled={entry.fileCount > 0} onSelect={() => setRemoveTarget(entry)}><span>Remove</span>{entry.fileCount > 0 ? <small>{removeReason(entry.fileCount)}</small> : null}</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
            <div className={styles.mobileTeachers}>{entry.teacherNames.length ? entry.teacherNames.map((name) => <span className={styles.teacherChip} key={name}>{name}</span>) : <span className={styles.muted}>No teacher yet</span>}</div>
            <span>{entry.fileCount ? <span className={styles.neutralChip}>{entry.fileCount} files</span> : <span className={styles.successChip}>Empty</span>}</span>
          </article>)}
        </div>
        </>
      ) : null}

      {addOpen ? (
        <CatalogDialog title="Add course" subtitle={[selectedSemesterName, selectedDepartmentName].filter(Boolean).join(", ")} onClose={() => setAddOpen(false)} busy={addCatalogEntry.isPending}>
          <form onSubmit={saveNewCourse} className={styles.dialogForm}>
            <label className={styles.dialogField}>
              <span>Course</span>
              <Select value={courseChoice} onChange={(event) => setCourseChoice(event.target.value)} disabled={courses.isPending || addCatalogEntry.isPending}>
                <option value="">Select a course</option>
                {unusedCourses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
                {unusedCourses.length === 0 ? <option value="__none__" disabled>All courses are already in this semester</option> : null}
                <option value={DIVIDER} disabled>────────────</option>
                <option value={CREATE_COURSE} className={styles.createCourseOption}>+ Create new course</option>
              </Select>
            </label>
            {courseChoice === CREATE_COURSE ? (
              <label className={styles.dialogField}>
                <span>New course name</span>
                <Input autoFocus value={newCourseName} onChange={(event) => setNewCourseName(event.target.value)} maxLength={160} placeholder="Enter course name" />
              </label>
            ) : null}
            {addError ? <p className={styles.dialogError} role="alert">{addError}</p> : null}
            <div className={styles.dialogActions}>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)} disabled={addCatalogEntry.isPending}>Cancel</Button>
              <Button type="submit" disabled={!canAdd || courses.isPending}>
                {addCatalogEntry.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {addCatalogEntry.isPending ? "Saving…" : "Save"}
              </Button>
            </div>
          </form>
        </CatalogDialog>
      ) : null}

      {renameTarget ? (
        <CatalogDialog title="Rename course" onClose={() => setRenameTarget(null)} busy={renameCatalogEntry.isPending}>
          <form onSubmit={saveRename} className={styles.dialogForm}>
            <label className={styles.dialogField}>
              <span>Course name</span>
              <Input autoFocus value={renameValue} onChange={(event) => setRenameValue(event.target.value)} maxLength={160} />
            </label>
            {renameError ? <p className={styles.dialogError} role="alert">{renameError}</p> : null}
            <div className={styles.dialogActions}>
              <Button type="button" variant="outline" onClick={() => setRenameTarget(null)} disabled={renameCatalogEntry.isPending}>Cancel</Button>
              <Button type="submit" disabled={!renameValue.trim() || renameCatalogEntry.isPending}>
                {renameCatalogEntry.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                Save
              </Button>
            </div>
          </form>
        </CatalogDialog>
      ) : null}

      {removeTarget ? (
        <CatalogDialog title="Remove course" onClose={() => setRemoveTarget(null)} busy={removeCatalogEntry.isPending}>
          <div className={styles.dialogForm}>
            <p>Remove <strong>{removeTarget.courseName}</strong> from this semester?</p>
            {removeError ? <p className={styles.dialogError} role="alert">{removeError}</p> : null}
            <div className={styles.dialogActions}>
              <Button type="button" variant="outline" onClick={() => setRemoveTarget(null)} disabled={removeCatalogEntry.isPending}>Cancel</Button>
              <Button type="button" variant="destructive" onClick={() => void confirmRemove()} disabled={removeCatalogEntry.isPending}>
                {removeCatalogEntry.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                Remove
              </Button>
            </div>
          </div>
        </CatalogDialog>
      ) : null}
    </div>
  );
}

function CatalogDialog({ title, subtitle, children, onClose, busy }: { title: string; subtitle?: string; children: React.ReactNode; onClose: () => void; busy: boolean }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className={styles.dialogBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-label={title}>
        <div className={styles.dialogHeader}>
          <h2>{title}</h2>
          <Button type="button" variant="ghost" size="icon" className={styles.dialogClose} aria-label="Close dialog" onClick={onClose} disabled={busy}><X aria-hidden="true" /></Button>
        </div>
        {subtitle ? <p className={styles.dialogSubtitle}>{subtitle}</p> : null}
        {children}
      </section>
    </div>,
    document.body,
  );
}