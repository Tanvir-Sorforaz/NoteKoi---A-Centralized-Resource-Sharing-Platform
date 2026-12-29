"use client";

import { Loader2, Plus, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api";
import { useCatalogEntries, useCourseList, useCreateCatalogEntry, useDepartmentList, useFixedSemesters, useRemoveCatalogEntry, useRenameCatalogEntry, useRenameSemester } from "../hooks";
import type { CatalogEntryCreateInput, CatalogEntryView } from "../types";
import styles from "./catalog-admin.module.css";

const removeReason = (count: number) => `Only an empty course can be removed. This one has ${count} ${count === 1 ? "file" : "files"}: delete them first.`;

export function CatalogAdmin() {
  const [semesterId, setSemesterId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [addSemesterId, setAddSemesterId] = useState("");
  const [addDepartmentId, setAddDepartmentId] = useState("");
  const [addMode, setAddMode] = useState<"existing" | "new">("existing");
  const [courseChoice, setCourseChoice] = useState("");
  const [newCourseName, setNewCourseName] = useState("");
  const [addError, setAddError] = useState("");
  const [renameTarget, setRenameTarget] = useState<CatalogEntryView | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");
  const [removeTarget, setRemoveTarget] = useState<CatalogEntryView | null>(null);
  const [removeError, setRemoveError] = useState("");
  const [semesterRenameOpen, setSemesterRenameOpen] = useState(false);
  const [semesterRenameValue, setSemesterRenameValue] = useState("");
  const [semesterRenameError, setSemesterRenameError] = useState("");

  const semesters = useFixedSemesters();
  const departments = useDepartmentList({ status: "all" });
  const entries = useCatalogEntries(semesterId, departmentId);
  const addCourses = useCourseList({ departmentId: addDepartmentId, status: "active" }, Boolean(addSemesterId && addDepartmentId));
  const addEntries = useCatalogEntries(addSemesterId, addDepartmentId);
  const addCatalogEntry = useCreateCatalogEntry();
  const renameCatalogEntry = useRenameCatalogEntry();
  const removeCatalogEntry = useRemoveCatalogEntry();
  const renameSemester = useRenameSemester();

  const selectedSemesterName = semesters.data?.find((semester) => semester.id === semesterId)?.name;
  const selectedDepartmentName = departments.data?.find((department) => department.id === departmentId)?.name;
  const addSemesterName = semesters.data?.find((semester) => semester.id === addSemesterId)?.name;
  const addDepartmentName = departments.data?.find((department) => department.id === addDepartmentId)?.name;
  const addScopeReady = Boolean(addSemesterId && addDepartmentId);
  const addLoading = addScopeReady && (addCourses.isPending || addEntries.isPending);
  const addLoadError = addScopeReady && (addCourses.isError || addEntries.isError)
    ? getErrorMessage(addCourses.error ?? addEntries.error)
    : "";
  const existingCourseIds = new Set((addEntries.data ?? []).map((entry) => entry.courseId));
  const unusedCourses = (addCourses.data ?? []).filter((course) => !existingCourseIds.has(course.id));
  const selectedExistingCourse = unusedCourses.find((course) => course.id === courseChoice);
  const trimmedNewName = newCourseName.trim();
  const canAdd = addScopeReady && !addCatalogEntry.isPending && !addLoading && (
    addMode === "new" ? trimmedNewName.length >= 2 : Boolean(selectedExistingCourse)
  );

  const missingScope = !semesterId && !departmentId
    ? {
        title: "Choose a semester and department",
        description: "Courses are grouped by the semester they are offered in and the department that owns them. Pick both above to view or manage that catalog.",
      }
    : !semesterId
      ? {
          title: "Choose a semester",
          description: `Select a semester to view the courses ${selectedDepartmentName ?? "this department"} offers.`,
        }
      : {
          title: "Choose a department",
          description: `Select a department to view the courses offered in ${selectedSemesterName ?? "this semester"}.`,
        };

  const openAdd = () => {
    setAddSemesterId(semesterId);
    setAddDepartmentId(departmentId);
    setAddMode("existing");
    setCourseChoice("");
    setNewCourseName("");
    setAddError("");
    setAddOpen(true);
  };

  const closeAdd = () => {
    if (addCatalogEntry.isPending) return;
    setAddOpen(false);
    setAddSemesterId("");
    setAddDepartmentId("");
    setAddError("");
  };

  const changeAddSemester = (value: string) => {
    setAddSemesterId(value);
    setCourseChoice("");
    setAddError("");
  };

  const changeAddDepartment = (value: string) => {
    setAddDepartmentId(value);
    setCourseChoice("");
    setNewCourseName("");
    setAddError("");
  };

  const saveNewCourse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canAdd) return;
    setAddError("");
    const input: CatalogEntryCreateInput = addMode === "new"
      ? { semesterId: addSemesterId, departmentId: addDepartmentId, newCourseName: trimmedNewName }
      : { semesterId: addSemesterId, departmentId: addDepartmentId, courseId: selectedExistingCourse!.id };
    try {
      await addCatalogEntry.mutateAsync(input);
      setSemesterId(addSemesterId);
      setDepartmentId(addDepartmentId);
      setAddOpen(false);
      setAddSemesterId("");
      setAddDepartmentId("");
    } catch (error) {
      setAddError(getErrorMessage(error));
    }
  };

  const openRename = (entry: CatalogEntryView) => {
    setRenameTarget(entry);
    setRenameValue(entry.courseName);
    setRenameError("");
  };

  const saveRename = async (event: FormEvent<HTMLFormElement>) => {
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

  const openSemesterRename = () => {
    if (!semesterId) return;
    setSemesterRenameValue(selectedSemesterName ?? "");
    setSemesterRenameError("");
    setSemesterRenameOpen(true);
  };

  const closeSemesterRename = () => {
    if (renameSemester.isPending) return;
    setSemesterRenameOpen(false);
    setSemesterRenameError("");
  };

  const saveSemesterRename = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!semesterId) return;
    const trimmed = semesterRenameValue.trim();
    if (trimmed.length < 2) {
      setSemesterRenameError("Semester name must be at least 2 characters.");
      return;
    }
    setSemesterRenameError("");
    try {
      await renameSemester.mutateAsync({ semesterId, name: trimmed });
      setSemesterRenameOpen(false);
    } catch (error) {
      setSemesterRenameError(getErrorMessage(error));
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
        <PageHeader
          title="Courses"
          description="Manage the course catalog for each semester and department. Courses added here become available to teachers and students in every college that offers the department."
        />
        <Button type="button" onClick={openAdd}><Plus aria-hidden="true" /> Add course</Button>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.filter}>
          <label htmlFor="catalog-semester-filter">Semester</label>
          <div className={styles.semesterFilterRow}>
            <Select
              id="catalog-semester-filter"
              aria-label="Browse catalog by semester"
              value={semesterId}
              onChange={(event) => setSemesterId(event.target.value)}
            >
              <option value="">Choose a semester</option>
              {semesters.data?.map((semester) => <option key={semester.id} value={semester.id}>{semester.name}</option>)}
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[48px]"
              disabled={!semesterId}
              onClick={openSemesterRename}
              aria-label={selectedSemesterName ? `Rename ${selectedSemesterName}` : "Rename selected semester"}
            >
              Rename semester
            </Button>
          </div>
        </div>
        <label className={styles.filter}>
          <span>Department</span>
          <Select aria-label="Browse catalog by department" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
            <option value="">Choose a department</option>
            {departments.data?.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}{department.isActive ? "" : " (inactive)"}
              </option>
            ))}
          </Select>
        </label>
        <p className={styles.filterNote}>This catalog is shared by every college that offers the department.</p>
      </div>

      {(!semesterId || !departmentId) ? <EmptyState title={missingScope.title} description={missingScope.description} /> : null}

      {semesterId && departmentId && entries.isPending ? <LoadingState label="Loading courses…" /> : null}

      {semesterId && departmentId && entries.isError ? (
        <ErrorState title="Could not load courses" description={getErrorMessage(entries.error)} onRetry={() => void entries.refetch()} />
      ) : null}

      {semesterId && departmentId && entries.data && entries.data.length === 0 ? (
        <EmptyState
          title="No courses in this catalog yet"
          description={`${selectedSemesterName ?? "This semester"}, ${selectedDepartmentName ?? "this department"} has no courses. Add one to make it available to teachers and students.`}
          action={<Button type="button" variant="outline" onClick={openAdd}><Plus aria-hidden="true" /> Add course</Button>}
        />
      ) : null}

      {semesterId && departmentId && entries.data && entries.data.length > 0 ? (
        <>
          <div className={styles.resultBar}>
            <div className={styles.resultTitle}>
              <h2>{selectedSemesterName} · {selectedDepartmentName}</h2>
              <span className={styles.resultContext}>Shared across every college</span>
            </div>
            <span className={styles.resultCount}>{entries.data.length} {entries.data.length === 1 ? "course" : "courses"}</span>
          </div>

          <div className={styles.table} role="table" aria-label={`Courses in ${selectedSemesterName ?? "selected semester"}, ${selectedDepartmentName ?? "selected department"}`}>
            <div className={styles.tableHead} role="row">
              <span role="columnheader">Course</span>
              <span role="columnheader">Teachers</span>
              <span role="columnheader">Files</span>
              <span role="columnheader">Actions</span>
            </div>
            {entries.data.map((entry, index) => (
              <div
                className={`${styles.tableRow} ${styles.rowEnter}`}
                role="row"
                key={entry.id}
                style={{ "--row-index": index } as CSSProperties}
              >
                <span className={styles.courseName} role="cell" title={entry.courseName}>{entry.courseName}</span>
                <span className={styles.teachers} role="cell">
                  {entry.teacherNames.length > 0
                    ? entry.teacherNames.map((name, teacherIndex) => <span className={styles.teacherChip} key={`${name}-${teacherIndex}`}>{name}</span>)
                    : <span className={styles.muted}>No teacher yet</span>}
                </span>
                <span className={styles.fileCount} role="cell"><FileCountChip count={entry.fileCount} /></span>
                <span role="cell">
                  <CourseActions entry={entry} onRename={() => openRename(entry)} onRemove={() => { setRemoveError(""); setRemoveTarget(entry); }} />
                </span>
              </div>
            ))}
          </div>

          <div className={styles.mobileCards}>
            {entries.data.map((entry, index) => (
              <article
                className={`${styles.mobileCard} ${styles.rowEnter}`}
                key={entry.id}
                style={{ "--row-index": index } as CSSProperties}
              >
                <div className={styles.mobileCardHeader}>
                  <h2>{entry.courseName}</h2>
                  <FileCountChip count={entry.fileCount} />
                </div>
                <div className={styles.teachers}>
                  {entry.teacherNames.length > 0
                    ? entry.teacherNames.map((name, teacherIndex) => <span className={styles.teacherChip} key={`${name}-${teacherIndex}`}>{name}</span>)
                    : <span className={styles.muted}>No teacher yet</span>}
                </div>
                <CourseActions card entry={entry} onRename={() => openRename(entry)} onRemove={() => { setRemoveError(""); setRemoveTarget(entry); }} />
              </article>
            ))}
          </div>
        </>
      ) : null}

      {addOpen ? (
        <CatalogDialog title="Add course" onClose={closeAdd} busy={addCatalogEntry.isPending}>
          <form onSubmit={saveNewCourse} className={styles.dialogForm}>
            <div className={styles.dialogGrid}>
              <label className={styles.dialogField}>
                <span>Semester</span>
                <Select
                  value={addSemesterId}
                  disabled={addCatalogEntry.isPending}
                  autoFocus={!addSemesterId}
                  onChange={(event) => changeAddSemester(event.target.value)}
                >
                  <option value="">Choose a semester</option>
                  {semesters.data?.map((semester) => <option key={semester.id} value={semester.id}>{semester.name}</option>)}
                </Select>
              </label>
              <label className={styles.dialogField}>
                <span>Department</span>
                <Select
                  value={addDepartmentId}
                  disabled={addCatalogEntry.isPending}
                  autoFocus={Boolean(addSemesterId) && !addDepartmentId}
                  onChange={(event) => changeAddDepartment(event.target.value)}
                >
                  <option value="">Choose a department</option>
                  {departments.data?.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}{department.isActive ? "" : " (inactive)"}
                    </option>
                  ))}
                </Select>
              </label>
            </div>

            {addScopeReady ? (
              <fieldset className={styles.choiceFieldset} disabled={addCatalogEntry.isPending}>
                <legend className={styles.choiceLegend}>Course</legend>
                {addLoading ? <p className={styles.inlineHint}>Loading courses for this catalog…</p> : null}
                {addLoadError ? (
                  <div className={styles.dialogError} role="alert">
                    <span>{addLoadError}</span>
                    <button
                      type="button"
                      className={styles.retryButton}
                      onClick={() => { void addCourses.refetch(); void addEntries.refetch(); }}
                    >
                      Retry
                    </button>
                  </div>
                ) : null}
                {!addLoading && !addLoadError ? (
                  <>
                    <div className={styles.choiceGroup} role="radiogroup" aria-label="Course source">
                      <label className={styles.choice}>
                        <input
                          type="radio"
                          name="course-source"
                          value="existing"
                          checked={addMode === "existing"}
                          onChange={() => { setAddMode("existing"); setAddError(""); }}
                        />
                        <span>Existing course</span>
                      </label>
                      <label className={styles.choice}>
                        <input
                          type="radio"
                          name="course-source"
                          value="new"
                          checked={addMode === "new"}
                          onChange={() => { setAddMode("new"); setAddError(""); }}
                        />
                        <span>New course</span>
                      </label>
                    </div>

                    {addMode === "existing" ? (
                      <div className={styles.choiceBody}>
                        <Select
                          aria-label="Choose an existing course"
                          value={courseChoice}
                          autoFocus={Boolean(courseChoice === "" && unusedCourses.length > 0)}
                          onChange={(event) => { setCourseChoice(event.target.value); setAddError(""); }}
                        >
                          <option value="">{unusedCourses.length === 0 ? "No existing courses available" : "Choose a course"}</option>
                          {unusedCourses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
                        </Select>
                        {unusedCourses.length === 0
                          ? <p className={styles.inlineHint}>Every active course in {addDepartmentName ?? "this department"} is already in this semester. Switch to New course to add another.</p>
                          : <p className={styles.inlineHint}>Only courses not already in this semester are listed.</p>}
                      </div>
                    ) : (
                      <div className={styles.choiceBody}>
                        <Input
                          autoFocus
                          aria-label="New course name"
                          value={newCourseName}
                          onChange={(event) => { setNewCourseName(event.target.value); setAddError(""); }}
                          maxLength={160}
                          placeholder="e.g. Data Structures"
                        />
                        <p className={trimmedNewName.length === 1 ? styles.fieldError : styles.inlineHint}>
                          {trimmedNewName.length === 1
                            ? "Name must be at least 2 characters."
                            : `Creates a new course in ${addDepartmentName ?? "the department"} and adds it to ${addSemesterName ?? "the semester"}.`}
                        </p>
                      </div>
                    )}
                  </>
                ) : null}
              </fieldset>
            ) : (
              <p className={styles.inlineHint}>Choose a semester and department to see the courses you can add.</p>
            )}

            {addError ? <p className={styles.dialogError} role="alert">{addError}</p> : null}
            <div className={styles.dialogActions}>
              <Button type="button" variant="outline" onClick={closeAdd} disabled={addCatalogEntry.isPending}>Cancel</Button>
              <Button type="submit" disabled={!canAdd}>
                {addCatalogEntry.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {addCatalogEntry.isPending ? "Adding…" : "Add course"}
              </Button>
            </div>
          </form>
        </CatalogDialog>
      ) : null}

      {renameTarget ? (
        <CatalogDialog title="Rename course" onClose={() => { if (!renameCatalogEntry.isPending) setRenameTarget(null); }} busy={renameCatalogEntry.isPending}>
          <form onSubmit={saveRename} className={styles.dialogForm}>
            <label className={styles.dialogField}>
              <span>Course name</span>
              <Input
                autoFocus
                value={renameValue}
                disabled={renameCatalogEntry.isPending}
                onChange={(event) => { setRenameValue(event.target.value); setRenameError(""); }}
                maxLength={160}
              />
            </label>
            <p className={styles.dialogHint}>This renames the course everywhere in {selectedDepartmentName ?? "its department"}, including other semesters.</p>
            {renameError ? <p className={styles.dialogError} role="alert">{renameError}</p> : null}
            <div className={styles.dialogActions}>
              <Button type="button" variant="outline" onClick={() => setRenameTarget(null)} disabled={renameCatalogEntry.isPending}>Cancel</Button>
              <Button type="submit" disabled={!renameValue.trim() || renameCatalogEntry.isPending}>
                {renameCatalogEntry.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {renameCatalogEntry.isPending ? "Saving…" : "Save"}
              </Button>
            </div>
          </form>
        </CatalogDialog>
      ) : null}

      {semesterRenameOpen ? (
        <CatalogDialog title="Rename semester" onClose={closeSemesterRename} busy={renameSemester.isPending}>
          <form onSubmit={(event) => void saveSemesterRename(event)} className={styles.dialogForm} noValidate>
            <label className={styles.dialogField}>
              <span>Semester name</span>
              <Input
                autoFocus
                value={semesterRenameValue}
                disabled={renameSemester.isPending}
                onChange={(event) => {
                  setSemesterRenameValue(event.target.value);
                  setSemesterRenameError("");
                }}
                maxLength={80}
                minLength={2}
                placeholder="e.g. Semester 1"
              />
            </label>
            <p className={styles.dialogHint}>
              This changes the semester label everywhere it appears, including the library and upload screens. Files
              already in this semester stay where they are.
            </p>
            {semesterRenameValue.trim().length === 1 ? (
              <p className={styles.fieldError}>Semester name must be at least 2 characters.</p>
            ) : null}
            {semesterRenameError ? <p className={styles.dialogError} role="alert">{semesterRenameError}</p> : null}
            <div className={styles.dialogActions}>
              <Button type="button" variant="outline" onClick={closeSemesterRename} disabled={renameSemester.isPending}>Cancel</Button>
              <Button type="submit" disabled={semesterRenameValue.trim().length < 2 || renameSemester.isPending}>
                {renameSemester.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {renameSemester.isPending ? "Saving…" : "Save rename"}
              </Button>
            </div>
          </form>
        </CatalogDialog>
      ) : null}

      {removeTarget ? (
        <CatalogDialog title="Remove from semester" onClose={() => { if (!removeCatalogEntry.isPending) setRemoveTarget(null); }} busy={removeCatalogEntry.isPending}>
          <div className={styles.dialogForm}>
            <p className={styles.dialogText}>
              Remove <strong>{removeTarget.courseName}</strong> from {[selectedSemesterName, selectedDepartmentName].filter(Boolean).join(" · ") || "this catalog"}?
            </p>
            <p className={styles.dialogHint}>The course stays in the department for other semesters. Its categories and any teacher links in this semester are removed.</p>
            {removeError ? <p className={styles.dialogError} role="alert">{removeError}</p> : null}
            <div className={styles.dialogActions}>
              <Button type="button" variant="outline" onClick={() => setRemoveTarget(null)} disabled={removeCatalogEntry.isPending}>Cancel</Button>
              <Button type="button" variant="destructive" onClick={() => void confirmRemove()} disabled={removeCatalogEntry.isPending}>
                {removeCatalogEntry.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {removeCatalogEntry.isPending ? "Removing…" : "Remove"}
              </Button>
            </div>
          </div>
        </CatalogDialog>
      ) : null}
    </div>
  );
}

function FileCountChip({ count }: { count: number }) {
  return count > 0
    ? <span className={styles.neutralChip}>{count} {count === 1 ? "file" : "files"}</span>
    : <span className={styles.successChip}>Empty</span>;
}

function CourseActions({ entry, card = false, onRename, onRemove }: { entry: CatalogEntryView; card?: boolean; onRename: () => void; onRemove: () => void }) {
  const size = card ? "default" : "sm";
  const blocked = entry.fileCount > 0;
  return (
    <div className={card ? styles.cardActions : styles.actions}>
      <Button type="button" size={size} variant="outline" aria-label={`Rename ${entry.courseName}`} onClick={onRename}>Rename</Button>
      <Button
        type="button"
        size={size}
        variant="outline"
        className={styles.dangerButton}
        disabled={blocked}
        title={blocked ? removeReason(entry.fileCount) : undefined}
        aria-label={blocked ? `Remove ${entry.courseName}. ${removeReason(entry.fileCount)}` : `Remove ${entry.courseName}`}
        onClick={onRemove}
      >
        Remove
      </Button>
    </div>
  );
}

function CatalogDialog({ title, children, onClose, busy }: { title: string; children: ReactNode; onClose: () => void; busy: boolean }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className={styles.dialogBackdrop} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-label={title}>
        <div className={styles.dialogHeader}>
          <h2>{title}</h2>
          <Button type="button" variant="ghost" size="icon" aria-label="Close dialog" onClick={onClose} disabled={busy}><X aria-hidden="true" /></Button>
        </div>
        {children}
      </section>
    </div>,
    document.body,
  );
}
