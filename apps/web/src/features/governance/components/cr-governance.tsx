"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMe } from "@/features/auth/hooks/use-auth";
import { getErrorMessage } from "@/lib/api";
import {
  useApproveDeletionRequest,
  useDenyDeletionRequest,
  useDismissReport,
  useEscalateDeletionRequest,
  useEscalateReport,
  useFetchPendingDeletionRequests,
  useFetchPendingReports,
  usePromoteResource,
  useResolveReport,
} from "../hooks";

const FIELD_CLASS =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type ReportDecision = "RESOLVED" | "DISMISSED";

export function CrGovernance() {
  const me = useMe();
  const roles = me.data?.roles ?? [];
  const canEscalate = roles.some((role) => role.role === "CR" || role.role === "CO_CR");
  const isSubAdmin = roles.some((role) => role.role === "SUB_ADMIN");
  const reports = useFetchPendingReports();
  const deletions = useFetchPendingDeletionRequests();
  const resolveReport = useResolveReport();
  const dismissReport = useDismissReport();
  const approveDeletion = useApproveDeletionRequest();
  const denyDeletion = useDenyDeletionRequest();
  const promote = usePromoteResource();
  const escalateReport = useEscalateReport();
  const escalateDeletion = useEscalateDeletionRequest();
  const [reasonById, setReasonById] = useState<Record<string, string>>({});
  const [escalatingId, setEscalatingId] = useState("");
  const [reportDecision, setReportDecision] = useState<{ id: string; decision: ReportDecision } | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [denyingId, setDenyingId] = useState("");
  const [denyReasons, setDenyReasons] = useState<Record<string, string>>({});
  const [denyError, setDenyError] = useState("");

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    }
  };

  const decideReport = async (id: string, decision: ReportDecision, note?: string) => {
    const ok = await run(() =>
      decision === "RESOLVED"
        ? resolveReport.mutateAsync(note ? { id, note } : id)
        : dismissReport.mutateAsync(note ? { id, note } : id),
    );
    if (ok) {
      setReportDecision(null);
      setDecisionNote("");
    }
  };

  const startReportDecision = (id: string, decision: ReportDecision) => {
    // The API requires a decision note from Sub Admins; CRs and Platform Admins may decide directly.
    if (isSubAdmin) {
      setDecisionNote("");
      setReportDecision({ id, decision });
      return;
    }
    void decideReport(id, decision);
  };

  const submitReportDecision = async () => {
    if (!reportDecision) return;
    const note = decisionNote.trim();
    if (note.length < 5) {
      toast.error("Add a decision note of at least 5 characters");
      return;
    }
    await decideReport(reportDecision.id, reportDecision.decision, note);
  };

  const startDeny = (id: string) => {
    setDenyError("");
    setDenyingId((current) => (current === id ? "" : id));
  };

  const submitDeny = async (id: string) => {
    const reason = (denyReasons[id] ?? "").trim();
    if (reason.length < 5) {
      setDenyError("Give a reason of at least 5 characters so the uploader knows why the file is kept.");
      return;
    }
    setDenyError("");
    const ok = await run(() => denyDeletion.mutateAsync({ id, reason }));
    if (ok) {
      setDenyingId("");
      setDenyReasons((current) => ({ ...current, [id]: "" }));
    }
  };

  const escalate = async (kind: "report" | "deletion", id: string) => {
    const reason = (reasonById[id] ?? "").trim();
    if (reason.length < 10) {
      toast.error("Explain the escalation in at least 10 characters");
      return;
    }
    const ok = await run(() =>
      kind === "report"
        ? escalateReport.mutateAsync({ reportId: id, reason })
        : escalateDeletion.mutateAsync({ deletionRequestId: id, reason }),
    );
    if (ok) {
      setEscalatingId("");
      setReasonById((current) => ({ ...current, [id]: "" }));
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Governance"
        description={
          canEscalate
            ? "Handle reports, deletion requests, promotions, and Sub Admin escalations."
            : "Handle reports, deletion requests, and promotions in your scope."
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-lg">Reports</CardTitle></CardHeader>
          <CardContent>
            {reports.isPending ? <LoadingState label="Loading reports…" /> : null}
            {reports.isError ? <ErrorState title="Could not load reports" onRetry={() => void reports.refetch()} /> : null}
            {reports.data?.length === 0 ? <EmptyState title="No pending reports" /> : null}
            <ul className="flex flex-col gap-3">
              {reports.data?.map((report) => (
                <li key={report.id} className="rounded-md border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{report.resource.title}</p>
                      <p className="text-xs text-muted-foreground">Reported by {report.reporter.name}</p>
                    </div>
                    <Badge variant="warning">PENDING</Badge>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">{report.reason}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" size="sm" onClick={() => startReportDecision(report.id, "RESOLVED")} disabled={resolveReport.isPending}>Resolve</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => startReportDecision(report.id, "DISMISSED")} disabled={dismissReport.isPending}>Dismiss</Button>
                    {canEscalate ? (
                      <Button type="button" size="sm" variant="secondary" onClick={() => setEscalatingId((value) => value === `report-${report.id}` ? "" : `report-${report.id}`)}>Escalate</Button>
                    ) : null}
                    {report.resource.uploaderType === "STUDENT" ? (
                      <Button type="button" size="sm" variant="ghost" onClick={() => void run(() => promote.mutateAsync(report.resource.id))} disabled={promote.isPending}>Promote to PLATFORM</Button>
                    ) : null}
                  </div>
                  {reportDecision?.id === report.id ? (
                    <div className="mt-3 flex flex-col gap-2 border-t pt-3">
                      <label htmlFor={`report-note-${report.id}`} className="text-sm font-medium">
                        Decision note for {reportDecision.decision === "RESOLVED" ? "resolving" : "dismissing"} this report
                      </label>
                      <textarea
                        id={`report-note-${report.id}`}
                        rows={3}
                        minLength={5}
                        maxLength={500}
                        value={decisionNote}
                        onChange={(event) => setDecisionNote(event.target.value)}
                        className={FIELD_CLASS}
                        placeholder="Explain the decision for the audit trail (5–500 characters)"
                      />
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button type="button" size="sm" variant="ghost" onClick={() => { setReportDecision(null); setDecisionNote(""); }}>Cancel</Button>
                        <Button type="button" size="sm" onClick={() => void submitReportDecision()} disabled={resolveReport.isPending || dismissReport.isPending || decisionNote.trim().length < 5}>
                          Confirm {reportDecision.decision === "RESOLVED" ? "resolve" : "dismiss"}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                  {canEscalate && escalatingId === `report-${report.id}` ? (
                    <div className="mt-3 flex flex-col gap-2 border-t pt-3">
                      <textarea
                        rows={3}
                        maxLength={500}
                        value={reasonById[report.id] ?? ""}
                        onChange={(event) => setReasonById((current) => ({ ...current, [report.id]: event.target.value }))}
                        className={FIELD_CLASS}
                        aria-label="Reason for Sub Admin escalation"
                        placeholder="Reason for Sub Admin escalation"
                      />
                      <div className="flex justify-end"><Button type="button" size="sm" onClick={() => void escalate("report", report.id)} disabled={escalateReport.isPending}>Send escalation</Button></div>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-lg">Deletion requests</CardTitle></CardHeader>
          <CardContent>
            {deletions.isPending ? <LoadingState label="Loading deletion requests…" /> : null}
            {deletions.isError ? <ErrorState title="Could not load deletion requests" onRetry={() => void deletions.refetch()} /> : null}
            {deletions.data?.length === 0 ? <EmptyState title="No pending deletion requests" /> : null}
            <ul className="flex flex-col gap-3">
              {deletions.data?.map((request) => (
                <li key={request.id} className="rounded-md border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{request.resource.title}</p>
                      <p className="text-xs text-muted-foreground">Requested by {request.requester.name}</p>
                    </div>
                    <Badge variant="warning">PENDING</Badge>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">{request.reason}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button type="button" size="sm" onClick={() => void run(() => approveDeletion.mutateAsync(request.id))} disabled={approveDeletion.isPending}>Approve</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => startDeny(request.id)} disabled={denyDeletion.isPending}>Deny</Button>
                    {canEscalate ? (
                      <Button type="button" size="sm" variant="secondary" onClick={() => setEscalatingId((value) => value === `deletion-${request.id}` ? "" : `deletion-${request.id}`)}>Escalate</Button>
                    ) : null}
                  </div>
                  {denyingId === request.id ? (
                    <div className="mt-3 flex flex-col gap-2 border-t pt-3">
                      <label htmlFor={`deny-reason-${request.id}`} className="text-sm font-medium">
                        Why is this file kept?
                      </label>
                      <textarea
                        id={`deny-reason-${request.id}`}
                        rows={3}
                        minLength={5}
                        maxLength={500}
                        value={denyReasons[request.id] ?? ""}
                        onChange={(event) => {
                          setDenyError("");
                          setDenyReasons((current) => ({ ...current, [request.id]: event.target.value }));
                        }}
                        className={FIELD_CLASS}
                        placeholder="Explain why the deletion request is denied (5–500 characters)"
                      />
                      {denyError ? <p className="text-sm text-destructive" role="alert">{denyError}</p> : null}
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button type="button" size="sm" variant="ghost" onClick={() => { setDenyingId(""); setDenyError(""); }}>Cancel</Button>
                        <Button type="button" size="sm" onClick={() => void submitDeny(request.id)} disabled={denyDeletion.isPending || (denyReasons[request.id] ?? "").trim().length < 5}>
                          Confirm keep file
                        </Button>
                      </div>
                    </div>
                  ) : null}
                  {canEscalate && escalatingId === `deletion-${request.id}` ? (
                    <div className="mt-3 flex flex-col gap-2 border-t pt-3">
                      <textarea
                        rows={3}
                        maxLength={500}
                        value={reasonById[request.id] ?? ""}
                        onChange={(event) => setReasonById((current) => ({ ...current, [request.id]: event.target.value }))}
                        className={FIELD_CLASS}
                        aria-label="Reason for Sub Admin escalation"
                        placeholder="Reason for Sub Admin escalation"
                      />
                      <div className="flex justify-end"><Button type="button" size="sm" onClick={() => void escalate("deletion", request.id)} disabled={escalateDeletion.isPending}>Send escalation</Button></div>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
