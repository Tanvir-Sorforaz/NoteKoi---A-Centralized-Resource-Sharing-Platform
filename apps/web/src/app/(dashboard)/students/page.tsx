"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/auth-guard";
import { LoadingState } from "@/components/states";
import { useMe } from "@/features/auth/hooks/use-auth";
import { useApproveStudent, useBatchStudents, useRejectStudent, useStudentVerifications } from "@/features/users/hooks";
import type { BatchStudentItem, StudentVerificationItem } from "@/features/users/types";
import { getErrorMessage } from "@/lib/api";
import { RejectForm } from "@/features/users/components/reject-form";

function batchName(item: Pick<BatchStudentItem, "department" | "session">) {
  const prefix = `${item.department.name}, `;
  return item.session.name.startsWith(prefix) ? item.session.name.slice(prefix.length) : item.session.name;
}

function StudentsContent() {
  const me = useMe();
  const router = useRouter();
  const user = me.data;
  const isCr = user?.roles.some((item) => item.role === "CR" || item.role === "CO_CR") ?? false;
  const canView = user?.type === "STUDENT" && user.profile?.kind === "student";
  const [tab, setTab] = useState<"waiting" | "members">("waiting");
  const [search, setSearch] = useState("");
  const waiting = useStudentVerifications({ status: "PENDING_VERIFICATION" }, isCr);
  const members = useBatchStudents({ q: search.trim() || undefined }, tab === "members" && Boolean(canView));

  useEffect(() => {
    if (user && canView) setTab(isCr ? "waiting" : "members");
    if (user && !canView) router.replace("/dashboard");
  }, [canView, isCr, router, user]);

  if (!user || !canView) return <LoadingState label="Loading students…" />;

  const profile = user.profile;
  if (!profile || profile.kind !== "student") return null;

  return (
    <section className="students-page">
      <header className="students-heading"><h1>Students</h1></header>
      {isCr ? (
        <div className="students-tabs" role="tablist" aria-label="Student lists">
          <button type="button" role="tab" aria-selected={tab === "waiting"} className={tab === "waiting" ? "active" : ""} onClick={() => setTab("waiting")}>Waiting for verification</button>
          <button type="button" role="tab" aria-selected={tab === "members"} className={tab === "members" ? "active" : ""} onClick={() => setTab("members")}>Batch members</button>
        </div>
      ) : null}

      {tab === "waiting" && isCr ? (
        <>
          <p className="students-info">Your batch: {profile.department.name}, {batchName(profile)}. You verify new students who register for it.</p>
          <VerificationList items={waiting.data ?? []} loading={waiting.isPending} error={waiting.isError ? getErrorMessage(waiting.error) : null} onRetry={() => void waiting.refetch()} />
        </>
      ) : (
        <>
          <div className="students-toolbar"><label htmlFor="batch-student-search">Search students</label><input id="batch-student-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={isCr ? "Search name or reg no" : "Search name"} /></div>
          <MemberList items={members.data ?? []} isCr={isCr} loading={members.isPending} error={members.isError ? getErrorMessage(members.error) : null} onRetry={() => void members.refetch()} />
        </>
      )}
    </section>
  );
}

function VerificationList({ items, loading, error, onRetry }: { items: StudentVerificationItem[]; loading: boolean; error: string | null; onRetry: () => void }) {
  if (loading) return <LoadingState label="Loading students awaiting verification…" />;
  if (error) return <div className="students-state error" role="alert">{error}<button type="button" onClick={onRetry}>Retry</button></div>;
  if (items.length === 0) return <div className="students-state">No students are waiting.</div>;

  return (
    <>
      <div className="students-table students-verification-table">
        <div className="students-table-head"><span>STUDENT</span><span>REG NO</span><span>EMAIL</span><span>BATCH</span><span>DECISION</span></div>
        {items.map((item) => <VerificationRow key={item.profileId} item={item} />)}
      </div>
      <div className="students-mobile-list">{items.map((item) => <VerificationCard key={item.profileId} item={item} />)}</div>
    </>
  );
}

function Person({ name, role }: { name: string; role: string }) {
  return <div className="students-person"><span className="students-avatar">{name.trim().charAt(0).toUpperCase() || "S"}</span><span className="students-person-copy"><strong>{name}</strong><span className="students-role-chip">{role}</span></span></div>;
}

function VerificationRow({ item }: { item: StudentVerificationItem }) {
  return <div className="students-table-row"><Person name={item.name} role="Student" /><span>{item.regNo}</span><span><span className={`students-email-chip ${item.emailVerifiedAt ? "verified" : "unverified"}`}>{item.emailVerifiedAt ? "Email verified" : "Email not verified"}</span></span><span>{item.department.name}, {batchName(item)}</span><DecisionActions item={item} /></div>;
}

function VerificationCard({ item }: { item: StudentVerificationItem }) {
  return <article className="students-mobile-card"><Person name={item.name} role="Student" /><p>Reg {item.regNo}, {item.department.name}, {batchName(item)}</p><span className={`students-email-chip ${item.emailVerifiedAt ? "verified" : "unverified"}`}>{item.emailVerifiedAt ? "Email verified" : "Email not verified"}</span><DecisionActions item={item} /></article>;
}

function DecisionActions({ item }: { item: StudentVerificationItem }) {
  const approve = useApproveStudent();
  const reject = useRejectStudent();
  const [rejecting, setRejecting] = useState(false);
  const [error, setError] = useState("");
  const decide = async (reason?: string) => {
    setError("");
    try {
      if (reason) await reject.mutateAsync({ profileId: item.profileId, reason });
      else await approve.mutateAsync(item.profileId);
      setRejecting(false);
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  };
  const form = rejecting ? <div className="students-reject-strip"><RejectForm title="Why is the registration rejected? The student will see this" isPending={reject.isPending} onCancel={() => { setRejecting(false); setError(""); }} onSubmit={(reason) => decide(reason)} />{error ? <p role="alert">{error}</p> : null}</div> : null;

  return (
    <>
      <div className="students-decisions"><button type="button" className="students-approve" onClick={() => void decide()} disabled={approve.isPending || reject.isPending}>{approve.isPending ? "Approving…" : "Approve"}</button><button type="button" className="students-reject" onClick={() => { setRejecting((value) => !value); setError(""); }} disabled={approve.isPending || reject.isPending}>Reject</button></div>
      {form}
    </>
  );
}

function MemberList({ items, isCr, loading, error, onRetry }: { items: BatchStudentItem[]; isCr: boolean; loading: boolean; error: string | null; onRetry: () => void }) {
  if (loading) return <LoadingState label="Loading batch members…" />;
  if (error) return <div className="students-state error" role="alert">{error}<button type="button" onClick={onRetry}>Retry</button></div>;
  if (items.length === 0) return <div className="students-state">No members yet.</div>;

  return (
    <>
      <div className={`students-table ${isCr ? "students-cr-members-table" : "students-member-table"}`}>
        <div className="students-table-head"><span>STUDENT</span>{isCr ? <span>REG NO</span> : null}<span>BATCH</span></div>
        {items.map((item) => <div className="students-table-row" key={item.profileId}><Person name={item.name} role={item.role === "CO_CR" ? "Co-CR" : item.role === "CR" ? "CR" : "Student"} />{isCr ? <span>{item.regNo}</span> : null}<span>{item.department.name}, {batchName(item)}</span></div>)}
      </div>
      <div className="students-mobile-list">{items.map((item) => <article className="students-mobile-card" key={item.profileId}><Person name={item.name} role={item.role === "CO_CR" ? "Co-CR" : item.role === "CR" ? "CR" : "Student"} />{isCr && item.regNo ? <p>Reg {item.regNo}, {item.department.name}, {batchName(item)}</p> : <p>{item.department.name}, {batchName(item)}</p>}</article>)}</div>
    </>
  );
}

export default function StudentsPage() {
  return <RequireAuth><StudentsContent /></RequireAuth>;
}