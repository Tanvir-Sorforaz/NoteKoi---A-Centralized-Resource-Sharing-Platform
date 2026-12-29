"use client";

import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCollegeDetail, useDepartmentSessions } from "@/features/academic/hooks";
import type { CollegeDepartmentLink, SessionSummary } from "@/features/academic/types";
import { useMe } from "@/features/auth/hooks/use-auth";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { getErrorMessage } from "@/lib/api";
import { useAppointCr, useReplaceCr, useRevokeRole, useRoles, useStudents } from "../hooks";
import type { RoleAssignment, StudentDirectoryItem } from "../types";

type RepresentativeRole = "CR" | "CO_CR";
interface BatchRef {
  collegeId: string;
  department: { id: string; name: string };
  session: SessionSummary;
}
interface AppointmentTarget {
  batch: BatchRef;
  role: RepresentativeRole;
  replaceRoleId?: string;
}
interface RevokeTarget {
  role: RoleAssignment;
}

export function SubAdminRepresentatives() {
  const me = useMe();
  const collegeId = me.data?.profile?.kind === "teacher" ? me.data.profile.college.id : "";
  const college = useCollegeDetail(collegeId);
  const roles = useRoles({ collegeId, limit: 100 });
  const [departmentId, setDepartmentId] = useState("");
  const [nameSearch, setNameSearch] = useState("");
  const [appointment, setAppointment] = useState<AppointmentTarget | null>(null);
  const [revocation, setRevocation] = useState<RevokeTarget | null>(null);
  const subAdminRoles = (roles.data ?? []).filter((role) => role.role === "CR" || role.role === "CO_CR");
  const searchTerm = nameSearch.trim().toLocaleLowerCase();
  const departments =
    college.data?.departments.filter(
      (department) => department.isActive && (!departmentId || department.id === departmentId),
    ) ??
    [];
  const hasSearchResults =
    !searchTerm ||
    subAdminRoles.some(
      (role) =>
        role.name.toLocaleLowerCase().includes(searchTerm) &&
        (!departmentId || role.department?.id === departmentId),
    );
  const isLoading = college.isPending || roles.isPending;

  return (
    <section className="portal-page cr-page">
      <header className="cr-page-heading">
        <h1>CR and Co-CR</h1>
        <p>Each batch has one CR and one Co-CR. They have the same powers.</p>
      </header>
      <div className="cr-toolbar" role="group" aria-label="Filter batch representatives">
        <label>
          <span>Department</span>
          <select aria-label="Filter by department" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
            <option value="">All departments</option>
            {college.data?.departments
              .filter((department) => department.isActive)
              .map((department) => (
                <option value={department.id} key={department.id}>
                  {department.name}
                </option>
              ))}
          </select>
        </label>
        <label className="cr-search">
          <span>Search representatives</span>
          <input
            aria-label="Search representatives by name"
            value={nameSearch}
            onChange={(event) => setNameSearch(event.target.value)}
            placeholder="Search a name"
          />
        </label>
      </div>
      {isLoading ? <LoadingState label="Loading batches…" /> : null}
      {college.isError ? (
        <ErrorState
          title="Could not load your college"
          description={getErrorMessage(college.error)}
          onRetry={() => void college.refetch()}
        />
      ) : null}
      {roles.isError ? (
        <ErrorState
          title="Could not load representatives"
          description={getErrorMessage(roles.error)}
          onRetry={() => void roles.refetch()}
        />
      ) : null}
      {!isLoading && !college.isError && !roles.isError && departments.length === 0 ? (
        <EmptyState title="No departments found." />
      ) : null}
      {!isLoading && !college.isError && !roles.isError && departments.length > 0 && !hasSearchResults ? (
        <EmptyState
          title="No representatives found"
          description="Try another name or clear the department filter."
        />
      ) : null}
      {college.data && !isLoading && !college.isError && !roles.isError && departments.length > 0 && hasSearchResults ? (
        <table className="portal-table cr-table" aria-label="Batch representative assignments">
          <colgroup>
            <col className="cr-batch-column" />
            <col className="cr-representative-column" />
            <col className="cr-representative-column" />
            <col className="cr-actions-column" />
          </colgroup>
          <thead className="cr-table-head">
            <tr>
              <th scope="col">Batch</th>
              <th scope="col">CR</th>
              <th scope="col">Co-CR</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          {departments.map((department) => (
            <DepartmentBatchRows
              key={department.id}
              collegeId={collegeId}
              department={department}
              roles={subAdminRoles}
              search={nameSearch}
              onAppoint={setAppointment}
              onRevoke={(role) => setRevocation({ role })}
            />
          ))}
        </table>
      ) : null}
      {appointment ? <AppointmentDialog target={appointment} roles={subAdminRoles} onClose={() => setAppointment(null)} /> : null}
      {revocation ? <RevokeDialog target={revocation} onClose={() => setRevocation(null)} /> : null}
    </section>
  );
}

function DepartmentBatchRows({ collegeId, department, roles, search, onAppoint, onRevoke }: {
  collegeId: string;
  department: CollegeDepartmentLink;
  roles: RoleAssignment[];
  search: string;
  onAppoint: (target: AppointmentTarget) => void;
  onRevoke: (role: RoleAssignment) => void;
}) {
  const sessions = useDepartmentSessions(department.id);
  const departmentHeading = (
    <tr className="cr-department-row">
      <th scope="rowgroup" colSpan={4}>
        {department.name}
      </th>
    </tr>
  );
  const departmentRowState = (message: string, isError = false) => (
    <tr className="cr-state-row">
      <td className={`cr-row-state${isError ? " cr-row-error" : ""}`} colSpan={4}>
        {message}
      </td>
    </tr>
  );

  if (sessions.isPending) {
    return <tbody>{departmentHeading}{departmentRowState(`Loading ${department.name} batches…`)}</tbody>;
  }
  if (sessions.isError) {
    return <tbody>{departmentHeading}{departmentRowState(getErrorMessage(sessions.error), true)}</tbody>;
  }
  if (sessions.data?.sessions.length === 0) {
    return <tbody>{departmentHeading}{departmentRowState(`No batches in ${department.name}.`)}</tbody>;
  }

  const query = search.trim().toLocaleLowerCase();
  const batches = (sessions.data?.sessions ?? []).map((session) => ({ collegeId, department: { id: department.id, name: department.name }, session }));
  const visible = batches.filter((batch) => {
    const assigned = roles.filter((role) => role.department?.id === department.id && role.session?.id === batch.session.id);
    return !query || assigned.some((role) => role.name.toLocaleLowerCase().includes(query));
  });
  if (query && visible.length === 0) return null;

  return (
    <tbody>
      {departmentHeading}
      {visible.map((batch) => {
        const assigned = roles.filter(
          (role) => role.department?.id === department.id && role.session?.id === batch.session.id,
        );
        const cr = assigned.find((role) => role.role === "CR");
        const coCr = assigned.find((role) => role.role === "CO_CR");
        return (
          <tr className="cr-table-row" key={batch.session.id}>
            <td className="cr-cell cr-batch-cell">
              <small className="cr-mobile-label">BATCH</small>
              <span className="portal-chip">{batch.session.name}</span>
            </td>
            <td className="cr-cell">
              <small className="cr-mobile-label">CR</small>
              <RepresentativeCell role={cr} />
            </td>
            <td className="cr-cell">
              <small className="cr-mobile-label">CO-CR</small>
              <RepresentativeCell role={coCr} />
            </td>
            <td className="cr-actions-cell">
              <div className="cr-actions">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      size="icon"
                      variant="outline"
                      className="cr-more-button"
                      aria-label={`Actions for ${department.name} ${batch.session.name}`}
                    >
                      <MoreHorizontal aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {cr ? (
                      <>
                        <DropdownMenuItem onSelect={() => onAppoint({ batch, role: "CR", replaceRoleId: cr.id })}>
                          Replace CR
                        </DropdownMenuItem>
                        <DropdownMenuItem className="danger-action" onSelect={() => onRevoke(cr)}>
                          Revoke CR
                        </DropdownMenuItem>
                      </>
                    ) : (
                      <DropdownMenuItem onSelect={() => onAppoint({ batch, role: "CR" })}>
                        Appoint CR
                      </DropdownMenuItem>
                    )}
                    {coCr ? (
                      <>
                        <DropdownMenuItem onSelect={() => onAppoint({ batch, role: "CO_CR", replaceRoleId: coCr.id })}>
                          Replace Co-CR
                        </DropdownMenuItem>
                        <DropdownMenuItem className="danger-action" onSelect={() => onRevoke(coCr)}>
                          Revoke Co-CR
                        </DropdownMenuItem>
                      </>
                    ) : (
                      <DropdownMenuItem onSelect={() => onAppoint({ batch, role: "CO_CR" })}>
                        Appoint Co-CR
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="cr-mobile-actions">
                {cr ? (
                  <>
                    <Button size="sm" variant="outline" onClick={() => onAppoint({ batch, role: "CR", replaceRoleId: cr.id })}>
                      Replace CR
                    </Button>
                    <Button size="sm" variant="outline" className="cr-danger-button" onClick={() => onRevoke(cr)}>
                      Revoke CR
                    </Button>
                  </>
                ) : (
                  <Button size="sm" onClick={() => onAppoint({ batch, role: "CR" })}>
                    Appoint CR
                  </Button>
                )}
                {coCr ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onAppoint({ batch, role: "CO_CR", replaceRoleId: coCr.id })}
                    >
                      Replace Co-CR
                    </Button>
                    <Button size="sm" variant="outline" className="cr-danger-button" onClick={() => onRevoke(coCr)}>
                      Revoke Co-CR
                    </Button>
                  </>
                ) : (
                  <Button size="sm" onClick={() => onAppoint({ batch, role: "CO_CR" })}>
                    Appoint Co-CR
                  </Button>
                )}
              </div>
            </td>
          </tr>
        );
      })}
    </tbody>
  );
}

function RepresentativeCell({ role }: { role?: RoleAssignment }) {
  return role ? (
    <span className="portal-person">
      <span className="portal-avatar cr-avatar" aria-hidden="true">
        {role.name.charAt(0).toUpperCase()}
      </span>
      <span className="portal-person-copy">
        <strong>{role.name}</strong>
      </span>
    </span>
  ) : (
    <span className="portal-chip cr-vacant">Vacant</span>
  );
}

function AppointmentDialog({ target, roles, onClose }: { target: AppointmentTarget; roles: RoleAssignment[]; onClose: () => void }) {
  const appoint = useAppointCr();
  const replace = useReplaceCr();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [role, setRole] = useState<RepresentativeRole>(target.role);
  const [error, setError] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const { batch } = target;
  const students = useStudents({ collegeId: batch.collegeId, departmentId: batch.department.id, sessionId: batch.session.id, q: debouncedSearch || undefined, limit: 100 });
  const heldIds = new Set(roles.filter((item) => item.department?.id === batch.department.id && item.session?.id === batch.session.id).map((item) => item.userId));
  const eligible = (students.data ?? []).filter((student) => !heldIds.has(student.userId));
  const mutationPending = appoint.isPending || replace.isPending;

  const submit = async () => {
    if (!selectedId) {
      setError("Choose a student from this batch.");
      return;
    }
    setError("");
    try {
      if (target.replaceRoleId) {
        await replace.mutateAsync({ roleId: target.replaceRoleId, input: { userId: selectedId, reason: "Replaced by the Sub Admin" } });
      } else {
        await appoint.mutateAsync({ userId: selectedId, role, collegeId: batch.collegeId, departmentId: batch.department.id, sessionId: batch.session.id });
      }
      onClose();
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  if (typeof document === "undefined") return null;
  return createPortal(<div className="portal-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !mutationPending) onClose(); }}>
    <section className="portal-dialog cr-dialog" role="dialog" aria-modal="true" aria-labelledby="cr-appoint-title">
      <h2 id="cr-appoint-title">{target.replaceRoleId ? `Replace ${target.role === "CR" ? "CR" : "Co-CR"}` : "Appoint representative"}</h2>
      <label className="cr-dialog-field">Role<select value={role} onChange={(event) => setRole(event.target.value === "CO_CR" ? "CO_CR" : "CR")} disabled={Boolean(target.replaceRoleId)}><option value="CR">CR</option><option value="CO_CR">Co-CR</option></select></label>
      <div className="cr-dialog-field"><span>Batch</span><div className="cr-batch-summary">{batch.department.name} · {batch.session.name}</div></div>
      <label className="cr-dialog-field">Find student<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or registration number" /></label>
      {students.isPending ? <p className="portal-muted">Searching active students…</p> : null}
      {students.isError ? <p className="portal-error">{getErrorMessage(students.error)}</p> : null}
      <label className="cr-dialog-field">Student<select aria-label="Student to appoint" value={selectedId} onChange={(event) => setSelectedId(event.target.value)} disabled={students.isPending || eligible.length === 0}><option value="">{eligible.length ? "Select a student" : "No eligible students found"}</option>{eligible.map((student: StudentDirectoryItem) => <option key={student.userId} value={student.userId}>{student.name} · {student.regNo}</option>)}</select></label>
      {error ? <p className="portal-error" role="alert">{error}</p> : null}
      <div className="portal-dialog-actions"><Button variant="outline" onClick={onClose} disabled={mutationPending}>Cancel</Button><Button className="portal-approve" onClick={() => void submit()} disabled={!selectedId || mutationPending}>{mutationPending ? "Saving…" : target.replaceRoleId ? "Replace" : "Appoint"}</Button></div>
    </section>
  </div>, document.body);
}

function RevokeDialog({ target, onClose }: { target: RevokeTarget; onClose: () => void }) {
  const revoke = useRevokeRole();
  const [error, setError] = useState("");
  const roleLabel = target.role.role === "CO_CR" ? "Co-CR" : "CR";

  const confirm = async () => {
    try {
      await revoke.mutateAsync({ roleId: target.role.id, reason: "Revoked by the Sub Admin" });
      onClose();
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  if (typeof document === "undefined") return null;
  return createPortal(<div className="portal-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !revoke.isPending) onClose(); }}>
    <section className="portal-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cr-revoke-title">
      <h2 id="cr-revoke-title">Revoke {roleLabel}?</h2>
      <p className="portal-info">{target.role.name} will lose {roleLabel} powers.</p>
      {error ? <p className="portal-error" role="alert">{error}</p> : null}
      <div className="portal-dialog-actions"><Button variant="outline" onClick={onClose} disabled={revoke.isPending}>Cancel</Button><Button className="cr-danger-button" onClick={() => void confirm()} disabled={revoke.isPending}>{revoke.isPending ? "Revoking…" : "Revoke"}</Button></div>
    </section>
  </div>, document.body);
}