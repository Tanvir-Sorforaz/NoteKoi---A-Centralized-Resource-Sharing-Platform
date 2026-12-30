"use client";

import { AnimatePresence, m } from "motion/react";
import { Info, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { SearchInput } from "@/components/search-input";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { getErrorMessage } from "@/lib/api";
import { motionTokens } from "@/lib/motion";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { formatDate, roleLabel, scopeLabel } from "../format";
import { useAppointCr, useReplaceCr, useRevokeRole, useRoles, useStudents } from "../hooks";
import type { RoleAssignment, StudentDirectoryItem } from "../types";

const FILTERS = [
  { value: "", label: "All roles" },
  { value: "CR", label: "CR" },
  { value: "CO_CR", label: "Co-CR" },
  { value: "SUB_ADMIN", label: "Sub Admin" },
] as const;

export const INPUT_CLASS =
  "flex h-11 w-full rounded-xl border border-[var(--control)] bg-[var(--panel)] px-3.5 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--text-3)] transition-colors duration-[var(--dur-micro)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]";

/** S2-F4 — appoint CR / Co-CR of a batch and revoke any role in scope. */
export function RoleManagement() {
  const [filter, setFilter] = useState<"" | "CR" | "CO_CR" | "SUB_ADMIN">("");
  const [assignmentSearch, setAssignmentSearch] = useState("");
  const roles = useRoles({ role: filter || undefined });
  const searchTerm = assignmentSearch.trim().toLowerCase();
  const visibleRoles = roles.data?.filter((role) => {
    if (!searchTerm) return true;

    return [role.name, role.email, roleLabel(role.role), scopeLabel(role)].some((value) =>
      value.toLowerCase().includes(searchTerm),
    );
  });

  return (
    <div className="grid items-start gap-5 min-[900px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <AppointCrForm />

      <section aria-labelledby="active-roles-title" className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] p-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2
                id="active-roles-title"
                className="font-display text-xl font-bold tracking-[-0.02em] text-[var(--ink)]"
              >
                Current assignments
              </h2>
              {roles.data ? (
                <span
                  aria-live="polite"
                  className="rounded-full bg-[var(--app)] px-2.5 py-1 text-xs font-medium text-[var(--text-2)]"
                >
                  {visibleRoles?.length !== roles.data.length
                    ? `${visibleRoles?.length ?? 0} of ${roles.data.length} shown`
                    : `${roles.data.length} ${roles.data.length === 1 ? "assignment" : "assignments"}`}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-[var(--text-2)]">Review roles by person, scope, or role type.</p>
          </div>
          <div className="grid w-full gap-2 sm:grid-cols-[minmax(0,1fr)_140px]">
            <SearchInput
              label="Search assignments"
              value={assignmentSearch}
              onChange={setAssignmentSearch}
              placeholder="Search name, email or scope…"
            />
            <Select
              aria-label="Filter roles"
              value={filter}
              onChange={(event) => setFilter(event.target.value as typeof filter)}
            >
              {FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {roles.isPending ? <LoadingState label="Loading role assignments…" /> : null}
        {roles.isError ? (
          <ErrorState
            title="Could not load role assignments"
            description={roles.error instanceof Error ? roles.error.message : undefined}
            onRetry={() => void roles.refetch()}
          />
        ) : null}
        {roles.data && visibleRoles?.length === 0 ? (
          <EmptyState
            title={searchTerm || filter ? "No matching assignments" : "No assignments yet"}
            description={
              searchTerm || filter
                ? "Try another name, email, scope, or role filter."
                : "Appoint a batch representative using the form above."
            }
          />
        ) : null}

        <ul className="flex flex-col gap-3">
          <AnimatePresence initial={false}>
            {visibleRoles?.map((role) => (
              <m.li
                key={role.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={motionTokens.spring.indicator}
              >
                <RoleRow role={role} />
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      </section>
    </div>
  );
}

function AppointCrForm() {
  const appointCr = useAppointCr();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<StudentDirectoryItem | null>(null);
  const [role, setRole] = useState<"CR" | "CO_CR">("CR");
  const [expiresAt, setExpiresAt] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(search);
  const students = useStudents({ q: debouncedSearch || undefined, limit: 25 });

  const reset = () => {
    setSelected(null);
    setSearch("");
    setRole("CR");
    setExpiresAt("");
    setReason("");
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selected) {
      setError("Pick the student who should become the representative");
      return;
    }

    setError(null);

    try {
      await appointCr.mutateAsync({
        userId: selected.userId,
        role,
        collegeId: selected.college.id,
        departmentId: selected.department.id,
        sessionId: selected.session.id,
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : undefined,
        reason: reason.trim() || undefined,
      });
      reset();
    } catch (requestError) {
      const message = getErrorMessage(requestError);
      setError(message);
      toast.error(message);
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row items-start justify-between gap-3 border-b border-[var(--border-c)] bg-[var(--app)]/50 px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--primary-tint)] text-[var(--primary-c)]">
            <UserRoundPlus className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <CardTitle className="text-lg">Appoint a representative</CardTitle>
            <CardDescription className="mt-1 text-sm">
              Choose a verified student; their batch sets the role scope.
            </CardDescription>
          </div>
        </div>
        <Badge variant="outline" className="hidden shrink-0 sm:inline-flex">
          CR / Co-CR
        </Badge>
      </CardHeader>
      <CardContent className="p-5 sm:p-6">
        <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
          <fieldset className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--border-c)] bg-[var(--app)]/40 p-4">
            <legend className="px-1 text-sm font-semibold text-[var(--ink)]">Student</legend>
            <SearchInput
              label="Search students"
              value={search}
              onChange={setSearch}
              placeholder="Search by name or registration number…"
            />
            {students.isPending ? <p className="text-sm text-[var(--text-3)]">Searching students…</p> : null}
            {students.isError ? (
              <p className="text-sm text-[var(--danger-c)]" role="alert">
                {students.error instanceof Error ? students.error.message : "Could not load students."}
              </p>
            ) : null}
            <label className="flex flex-col gap-1.5 text-sm font-medium text-[var(--ink)]">
              Student to appoint
              <Select
                aria-label="Student to appoint"
                value={selected?.userId ?? ""}
                onChange={(event) => {
                  const next = students.data?.find((student) => student.userId === event.target.value) ?? null;
                  setSelected(next);
                }}
                disabled={!students.data || students.data.length === 0}
              >
                <option value="">
                  {students.data && students.data.length === 0 ? "No student found" : "Select a student"}
                </option>
                {students.data?.map((student) => (
                  <option key={student.userId} value={student.userId}>
                    {student.name} · {student.regNo} · {student.department.name} · {student.session.name}
                  </option>
                ))}
              </Select>
            </label>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium">
              Role
              <Select value={role} onChange={(event) => setRole(event.target.value === "CO_CR" ? "CO_CR" : "CR")}>
                <option value="CR">CR</option>
                <option value="CO_CR">Co-CR</option>
              </Select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Expires (optional)
              <input
                type="date"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
              Reason (optional)
              <input
                type="text"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Add context for the audit trail"
                className={INPUT_CLASS}
                maxLength={300}
              />
            </label>
          </div>

          <p aria-live="polite" className="flex items-start gap-2 rounded-xl bg-[var(--app)]/55 px-3.5 py-3 text-sm text-[var(--text-2)]">
            <Info className="mt-0.5 size-4 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
            <span>
              {selected
                ? `Scope: ${selected.college.name} → ${selected.department.name} → ${selected.session.name}`
                : "The selected student's college, department, and session set the assignment scope."}
            </span>
          </p>

          {error ? <FieldError>{error}</FieldError> : null}

          <footer className="flex flex-col gap-3 border-t border-[var(--border-c)] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-[var(--text-3)]">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              One CR and one Co-CR per batch. Use Replace for an audited handover.
            </p>
            <div className="flex shrink-0 gap-2">
              <Button type="button" variant="ghost" onClick={reset} disabled={appointCr.isPending}>
                Clear
              </Button>
              <Button type="submit" disabled={appointCr.isPending}>
                {appointCr.isPending ? "Appointing…" : `Appoint ${role === "CO_CR" ? "Co-CR" : "CR"}`}
              </Button>
            </div>
          </footer>
        </form>
      </CardContent>
    </Card>
  );
}

export function RoleRow({ role }: { role: RoleAssignment }) {
  const revoke = useRevokeRole();
  const replace = useReplaceCr();
  const [isRevoking, setIsRevoking] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [replaceSearch, setReplaceSearch] = useState("");
  const [replaceSelectedId, setReplaceSelectedId] = useState("");
  const [replaceReason, setReplaceReason] = useState("");
  const [replaceError, setReplaceError] = useState<string | null>(null);
  const debouncedReplaceSearch = useDebouncedValue(replaceSearch);
  const canReplace =
    (role.role === "CR" || role.role === "CO_CR") &&
    Boolean(role.college && role.department && role.session);
  const replaceStudents = useStudents(
    {
      collegeId: role.college?.id,
      departmentId: role.department?.id,
      sessionId: role.session?.id,
      q: debouncedReplaceSearch || undefined,
      limit: 100,
    },
    isReplacing && canReplace,
  );
  const eligibleStudents = (replaceStudents.data ?? []).filter(
    (student) =>
      student.userId !== role.userId &&
      !student.roles.some((assignment) => assignment.role === "CR" || assignment.role === "CO_CR"),
  );

  const resetReplace = () => {
    setReplaceSearch("");
    setReplaceSelectedId("");
    setReplaceReason("");
    setReplaceError(null);
  };

  const handleRevoke = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (reason.trim().length < 5) {
      setError("Give the reason (at least 5 characters) so the audit trail is useful");
      return;
    }

    setError(null);

    try {
      await revoke.mutateAsync({ roleId: role.id, reason: reason.trim() });
      setIsRevoking(false);
      setReason("");
    } catch (requestError) {
      const message = getErrorMessage(requestError);
      setError(message);
    }
  };

  const handleReplace = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!replaceSelectedId) {
      setReplaceError("Pick the student who should take over this role");
      return;
    }

    setReplaceError(null);

    try {
      await replace.mutateAsync({
        roleId: role.id,
        input: {
          userId: replaceSelectedId,
          reason: replaceReason.trim() || undefined,
        },
      });
      setIsReplacing(false);
      resetReplace();
    } catch (requestError) {
      setReplaceError(getErrorMessage(requestError));
    }
  };

  return (
    <Card>
      <CardContent className="p-4 sm:p-[18px]">
        <div className="flex flex-col gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold tracking-[-0.01em] text-[var(--ink)]">{role.name}</p>
              <Badge variant={role.role === "SUB_ADMIN" ? "default" : "secondary"}>{roleLabel(role.role)}</Badge>
              {role.appointmentType === "EMERGENCY" ? <Badge variant="destructive">Emergency</Badge> : null}
            </div>
            <p className="mt-0.5 break-words text-sm text-[var(--text-2)]">{role.email}</p>
            <p className="mt-2 break-words text-sm leading-relaxed text-[var(--ink)]">{scopeLabel(role)}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-2)]">
              Assigned {formatDate(role.assignedAt)} <span aria-hidden="true">·</span>{" "}
              {role.expiresAt ? `Expires ${formatDate(role.expiresAt)}` : "No expiry"}
            </p>
          </div>
          {isRevoking || isReplacing ? null : (
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-c)] pt-3">
              {canReplace ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-[48px]"
                  aria-label={`Replace ${roleLabel(role.role)} for ${role.name}`}
                  onClick={() => {
                    resetReplace();
                    setIsRevoking(false);
                    setIsReplacing(true);
                  }}
                >
                  Replace {roleLabel(role.role)}
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="ghost"
                className="min-h-[48px] text-[var(--danger-c)] hover:bg-[var(--danger-tint)] hover:text-[var(--danger-c)]"
                aria-label={`Revoke ${roleLabel(role.role)} for ${role.name}`}
                onClick={() => {
                  setError(null);
                  setIsReplacing(false);
                  setIsRevoking(true);
                }}
              >
                Revoke role
              </Button>
            </div>
          )}
        </div>

        {isReplacing ? (
          <form className="flex flex-col gap-2 rounded-md border bg-muted/30 p-4" onSubmit={handleReplace} noValidate>
            <p className="text-sm font-medium">
              Replace {roleLabel(role.role)} for {role.name}
            </p>
            <p className="text-xs text-muted-foreground">
              The replacement must be a verified student in {scopeLabel(role)}. {role.name} loses the role as soon as
              you confirm.
            </p>
            <SearchInput
              label={`Search students in ${scopeLabel(role)}`}
              value={replaceSearch}
              onChange={setReplaceSearch}
              placeholder="Search by name or registration number…"
            />
            {replaceStudents.isError ? (
              <p className="text-sm text-destructive" role="alert">
                {getErrorMessage(replaceStudents.error)}
              </p>
            ) : null}
            <Select
              aria-label="Replacement student"
              value={replaceSelectedId}
              onChange={(event) => {
                setReplaceSelectedId(event.target.value);
                setReplaceError(null);
              }}
              disabled={replaceStudents.isPending || eligibleStudents.length === 0}
            >
              <option value="">
                {replaceStudents.isPending
                  ? "Searching students…"
                  : eligibleStudents.length === 0
                    ? "No eligible students found"
                    : "Select a student"}
              </option>
              {eligibleStudents.map((student) => (
                <option key={student.userId} value={student.userId}>
                  {student.name} · {student.regNo}
                </option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              Current {roleLabel(role.role)}s and students already holding a representative role in this batch are
              hidden. Search by a different name if the list is empty.
            </p>
            <input
              type="text"
              value={replaceReason}
              onChange={(event) => setReplaceReason(event.target.value)}
              placeholder="Reason (optional, up to 300 characters)"
              className={INPUT_CLASS}
              aria-label="Replacement reason"
              maxLength={300}
            />
            {replaceError ? <FieldError>{replaceError}</FieldError> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" className="min-h-[48px]" disabled={replace.isPending || !replaceSelectedId}>
                {replace.isPending ? "Replacing…" : "Confirm replacement"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-[48px]"
                onClick={() => {
                  setIsReplacing(false);
                  resetReplace();
                }}
                disabled={replace.isPending}
              >
                Cancel
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              The old role is revoked in the same transaction and both changes stay in the audit trail.
            </p>
          </form>
        ) : null}

        {isRevoking ? (
          <form className="flex flex-col gap-2 rounded-md border bg-muted/30 p-4" onSubmit={handleRevoke} noValidate>
            <p className="text-sm font-medium">
              Revoke {roleLabel(role.role)} from {role.name}
            </p>
            <input
              type="text"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Reason (required, 5–500 characters)"
              className={INPUT_CLASS}
              aria-label="Revocation reason"
              maxLength={500}
            />
            {error ? <FieldError>{error}</FieldError> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" variant="destructive" className="min-h-[48px]" disabled={revoke.isPending}>
                {revoke.isPending ? "Revoking…" : "Confirm revocation"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="min-h-[48px]"
                onClick={() => {
                  setIsRevoking(false);
                  setReason("");
                  setError(null);
                }}
                disabled={revoke.isPending}
              >
                Cancel
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Revocation keeps the row and the audit trail; the person simply stops holding the role.
            </p>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}



