"use client";

import { useEffect, useState, type FormEvent } from "react";
import { StatePanel } from "@/components/state-panel";
import { ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMe } from "@/features/auth/hooks/use-auth";
import { AUDIENCE_META, formatResourceState, formatResourceType } from "@/features/resources/format";
import { useResourceDetail } from "@/features/resources/hooks";
import type { ResourceAudience, ResourceDetail, ResourceState, ResourceType } from "@/features/resources/types";
import { ApiError, getErrorMessage } from "@/lib/api";
import {
  useAuditLogs,
  useDecideEscalation,
  useFetchEscalations,
  useOverrideResourceDelete,
  useOverrideResourceUpdate,
  useRevokePlatformResource,
} from "../hooks";
import type { EscalationQueueItem, OverrideResourcePatch } from "../types";
import { ResourcePicker, SelectedResourceRow, type ResourceSelection } from "./resource-picker";

const RESOURCE_TYPE_OPTIONS: ResourceType[] = ["NOTES", "SLIDES", "ASSIGNMENT", "QUESTION_BANK", "BOOK", "OTHER"];
const AUDIENCE_OPTIONS: ResourceAudience[] = ["PRIVATE", "COLLEGE", "PERMITTED", "PLATFORM"];
const STATE_OPTIONS: ResourceState[] = ["PENDING", "IN_REVIEW", "APPROVED", "REJECTED", "DELETED"];

const FIELD_CLASS =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const SELECT_CLASS =
  "flex h-[48px] w-full appearance-none rounded-full border border-[var(--control)] bg-[var(--panel)] px-[18px] py-2 pr-10 text-[14px] font-semibold text-[var(--ink)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--panel)] disabled:cursor-not-allowed disabled:opacity-50";

type EscalationDecision = "RESOLVED" | "DISMISSED" | "APPROVED" | "DENIED";

const isNotFound = (error: unknown): boolean => error instanceof ApiError && error.status === 404;

const escalationOptions = (escalation: EscalationQueueItem): { decision: EscalationDecision; label: string }[] =>
  escalation.reportId
    ? [
        { decision: "RESOLVED", label: "Resolve report" },
        { decision: "DISMISSED", label: "Dismiss report" },
      ]
    : [
        { decision: "APPROVED", label: "Approve deletion" },
        { decision: "DENIED", label: "Deny deletion" },
      ];

export function PlatformGovernance({ platformAdmin }: { platformAdmin: boolean }) {
  const me = useMe();
  const roles = me.data?.roles ?? [];
  const canDecideEscalations = roles.some((role) => role.role === "PLATFORM_ADMIN" || role.role === "SUB_ADMIN");
  const canRevokePlatform = roles.some((role) => role.role === "PLATFORM_ADMIN" || role.role === "SUB_ADMIN");
  const requiresDecisionNote = roles.some((role) => role.role === "SUB_ADMIN");

  return (
    <div className="flex flex-col gap-5">
      {canRevokePlatform || platformAdmin ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <EscalationsCard canDecide={canDecideEscalations} requiresNote={requiresDecisionNote} />
          <div className="flex flex-col gap-5">
            {canRevokePlatform ? <RevokePlatformCard /> : null}
            {platformAdmin ? <OverrideDeleteCard /> : null}
          </div>
        </div>
      ) : (
        <EscalationsCard canDecide={canDecideEscalations} requiresNote={requiresDecisionNote} />
      )}
      {platformAdmin ? <OverrideUpdateCard /> : null}
      {platformAdmin ? <AuditLogCard /> : null}
    </div>
  );
}

function EscalationsCard({ canDecide, requiresNote }: { canDecide: boolean; requiresNote: boolean }) {
  const escalations = useFetchEscalations();
  const decide = useDecideEscalation();
  const [pendingDecision, setPendingDecision] = useState<{ id: string; decision: EscalationDecision } | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const runDecision = async (id: string, decision: EscalationDecision, decisionNote?: string) => {
    try {
      await decide.mutateAsync({ id, decision, note: decisionNote });
      setPendingDecision(null);
      setNote("");
      setError("");
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  const startDecision = (escalation: EscalationQueueItem, decision: EscalationDecision) => {
    setError("");
    // Sub Admins must attach a decision note; Platform Admins may decide directly.
    if (requiresNote) {
      setNote("");
      setPendingDecision({ id: escalation.id, decision });
      return;
    }
    setPendingDecision(null);
    void runDecision(escalation.id, decision);
  };

  const submitDecision = async () => {
    if (!pendingDecision) return;
    const trimmed = note.trim();
    if (trimmed.length < 5) {
      setError("Add a decision note of at least 5 characters.");
      return;
    }
    await runDecision(pendingDecision.id, pendingDecision.decision, trimmed);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Escalations</CardTitle>
        <p className="text-xs text-muted-foreground">
          CR and Co-CR escalations waiting for Sub Admin or Platform Admin review.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {escalations.isPending ? <LoadingState label="Loading escalations…" /> : null}
        {escalations.isError ? (
          <ErrorState title="Could not load escalations" onRetry={() => void escalations.refetch()} />
        ) : null}
        {escalations.data?.length === 0 ? (
          <StatePanel
            variant="queue"
            title="No open escalations"
            description="Escalated reports and deletion requests requiring a decision appear here."
          />
        ) : null}
        {escalations.data && escalations.data.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {escalations.data.map((escalation) => (
              <li key={escalation.id} className="rounded-xl border border-[var(--border-c)] bg-[var(--panel)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words font-medium">{escalation.resource.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {escalation.resource.uploader.name} · {formatResourceType(escalation.resource.resourceType)} ·{" "}
                      {escalation.resource.course.name}
                      {escalation.resource.session ? ` · ${escalation.resource.session.name}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline">{escalation.reportId ? "Report" : "Deletion request"}</Badge>
                    <Badge variant="warning">OPEN</Badge>
                  </div>
                </div>
                <p className="mt-3 break-words text-sm text-[var(--text-2)]">{escalation.reason}</p>
                {escalation.report ? (
                  <p className="mt-2 break-words text-xs text-muted-foreground">
                    Reported issue: {escalation.report.reason}
                  </p>
                ) : null}
                {escalation.deletionRequest ? (
                  <p className="mt-2 break-words text-xs text-muted-foreground">
                    Deletion request: {escalation.deletionRequest.reason}
                  </p>
                ) : null}
                <p className="mt-2 text-xs text-muted-foreground">
                  Escalated by {escalation.escalatedBy.name}
                  {escalation.assignedTo ? ` · Assigned to ${escalation.assignedTo.name}` : " · Unassigned"}
                </p>

                {canDecide ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {escalationOptions(escalation).map((option, index) => (
                      <Button
                        key={option.decision}
                        type="button"
                        size="sm"
                        variant={index === 0 ? "default" : "outline"}
                        className="min-h-[48px]"
                        disabled={decide.isPending}
                        onClick={() => startDecision(escalation, option.decision)}
                      >
                        {option.label}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Only a Sub Admin or Platform Admin can decide this escalation.
                  </p>
                )}

                {pendingDecision?.id === escalation.id ? (
                  <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border-c)] pt-3">
                    <label htmlFor={`escalation-note-${escalation.id}`} className="text-sm font-medium">
                      Decision note
                    </label>
                    <textarea
                      id={`escalation-note-${escalation.id}`}
                      rows={3}
                      minLength={5}
                      maxLength={500}
                      value={note}
                      onChange={(event) => {
                        setNote(event.target.value);
                        setError("");
                      }}
                      className={FIELD_CLASS}
                      placeholder="Explain the decision for the audit trail (5–500 characters)"
                    />
                    {error ? (
                      <p className="text-sm text-[var(--danger-c)]" role="alert">
                        {error}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="min-h-[48px]"
                        onClick={() => {
                          setPendingDecision(null);
                          setNote("");
                          setError("");
                        }}
                        disabled={decide.isPending}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="min-h-[48px]"
                        onClick={() => void submitDecision()}
                        disabled={decide.isPending || note.trim().length < 5}
                      >
                        {decide.isPending ? "Saving…" : "Confirm decision"}
                      </Button>
                    </div>
                  </div>
                ) : null}
                {!pendingDecision && error && canDecide ? (
                  <p className="mt-2 text-sm text-[var(--danger-c)]" role="alert">
                    {error}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ResourceMeta({ detail }: { detail: ResourceDetail }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl border border-[var(--border-c)] bg-[var(--panel)] px-4 py-3 text-sm">
      <div>
        <dt className="text-xs text-muted-foreground">Type</dt>
        <dd className="break-words">{formatResourceType(detail.resourceType)}</dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">Audience</dt>
        <dd className="break-words">{AUDIENCE_META[detail.audience].label}</dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">State</dt>
        <dd className="break-words">{formatResourceState(detail.state)}</dd>
      </div>
      <div>
        <dt className="text-xs text-muted-foreground">Uploader</dt>
        <dd className="break-words">{detail.uploader.name}</dd>
      </div>
    </dl>
  );
}

function NotFoundHint({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-[var(--border-c)] bg-[var(--app)] px-4 py-3 text-sm text-[var(--text-2)]">
      {children}
    </p>
  );
}

function RevokePlatformCard() {
  const revoke = useRevokePlatformResource();
  const [selection, setSelection] = useState<ResourceSelection | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const detail = useResourceDetail(selection?.id ?? "");

  const choose = (next: ResourceSelection) => {
    setSelection(next);
    setConfirming(false);
    setError("");
  };

  const clear = () => {
    setSelection(null);
    setConfirming(false);
    setError("");
  };

  const confirmRevoke = async () => {
    if (!selection) return;
    try {
      await revoke.mutateAsync(selection.id);
      clear();
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  const detailUnavailable = detail.isError && isNotFound(detail.error);
  const detailFailed = detail.isError && !detailUnavailable;
  const notPlatform = detail.data && detail.data.audience !== "PLATFORM";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Revoke PLATFORM publication</CardTitle>
        <p className="text-xs text-muted-foreground">
          Returns a published file to its uploader&apos;s private or college audience.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {selection ? (
          <>
            <SelectedResourceRow selection={selection} title={detail.data?.title} onChange={clear} />
            {detail.isPending ? <LoadingState label="Loading resource details…" /> : null}
            {detailFailed ? (
              <p className="text-sm text-[var(--danger-c)]" role="alert">
                {getErrorMessage(detail.error)}
              </p>
            ) : null}
            {detailUnavailable ? (
              <NotFoundHint>
                Current details are not readable in your library. Revocation only succeeds for resources currently
                published to PLATFORM.
              </NotFoundHint>
            ) : null}
            {detail.data ? <ResourceMeta detail={detail.data} /> : null}
            {notPlatform ? (
              <p className="text-sm text-[var(--warning-c)]" role="status">
                This file is not currently published to PLATFORM, so it cannot be revoked here.
              </p>
            ) : null}
            {error ? (
              <p className="text-sm text-[var(--danger-c)]" role="alert">
                {error}
              </p>
            ) : null}

            {notPlatform ? (
              <div>
                <Button type="button" variant="outline" className="min-h-[48px]" onClick={clear}>
                  Choose another resource
                </Button>
              </div>
            ) : !confirming ? (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[48px]"
                  onClick={() => {
                    setError("");
                    setConfirming(true);
                  }}
                  disabled={revoke.isPending}
                >
                  Revoke PLATFORM publication
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3 rounded-xl border border-[var(--alert)]/30 bg-[var(--danger-tint)] p-4">
                <p className="text-sm font-semibold text-[var(--ink)]">Revoke platform access?</p>
                <p className="text-sm text-[var(--text-2)]">
                  {detail.data?.uploaderType === "STUDENT"
                    ? "The file returns to its college audience."
                    : "The file returns to its uploader's private audience."}{" "}
                  It will no longer appear in the platform library.
                </p>
                {error ? (
                  <p className="text-sm text-[var(--danger-c)]" role="alert">
                    {error}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[48px]"
                    onClick={() => {
                      setConfirming(false);
                      setError("");
                    }}
                    disabled={revoke.isPending}
                  >
                    Keep published
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="min-h-[48px]"
                    onClick={() => void confirmRevoke()}
                    disabled={revoke.isPending}
                  >
                    {revoke.isPending ? "Revoking…" : "Confirm revoke"}
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <ResourcePicker label="Find a published resource" onSelect={choose} />
        )}
      </CardContent>
    </Card>
  );
}

function OverrideDeleteCard() {
  const overrideDelete = useOverrideResourceDelete();
  const [selection, setSelection] = useState<ResourceSelection | null>(null);
  const [justification, setJustification] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const detail = useResourceDetail(selection?.id ?? "");
  const detailUnavailable = detail.isError && isNotFound(detail.error);
  const detailFailed = detail.isError && !detailUnavailable;

  const choose = (next: ResourceSelection) => {
    setSelection(next);
    setJustification("");
    setConfirming(false);
    setError("");
  };

  const clear = () => {
    setSelection(null);
    setJustification("");
    setConfirming(false);
    setError("");
  };

  const review = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selection) return;
    const trimmed = justification.trim();
    if (trimmed.length < 10) {
      setError("Add a justification of at least 10 characters (required for the audit log).");
      return;
    }
    setError("");
    setConfirming(true);
  };

  const confirmDelete = async () => {
    if (!selection) return;
    const trimmed = justification.trim();
    try {
      await overrideDelete.mutateAsync({ id: selection.id, justification: trimmed });
      clear();
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg text-[var(--danger-c)]">Soft delete resource</CardTitle>
        <p className="text-xs text-muted-foreground">
          Destructive and separate from field overrides. Hides the file everywhere and writes an immutable audit
          entry.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {selection ? (
          <>
            <SelectedResourceRow selection={selection} title={detail.data?.title} onChange={clear} />
            {detail.isPending ? <LoadingState label="Loading resource details…" /> : null}
            {detailFailed ? (
              <p className="text-sm text-[var(--danger-c)]" role="alert">
                {getErrorMessage(detail.error)}
              </p>
            ) : null}
            {detailUnavailable ? (
              <NotFoundHint>
                Current details are not readable in your library. The soft delete still runs against this resource
                ID.
              </NotFoundHint>
            ) : null}
            {detail.data ? <ResourceMeta detail={detail.data} /> : null}

            {!confirming ? (
              <form className="flex flex-col gap-2" onSubmit={review}>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <label htmlFor="override-delete-justification">Justification</label>
                  <span className="nk-tabular">{justification.trim().length} / 1000</span>
                </div>
                <textarea
                  id="override-delete-justification"
                  rows={3}
                  maxLength={1000}
                  value={justification}
                  onChange={(event) => {
                    setJustification(event.target.value);
                    setError("");
                  }}
                  placeholder="Mandatory justification (10–1000 characters)"
                  className={FIELD_CLASS}
                />
                {error ? (
                  <p className="text-sm text-[var(--danger-c)]" role="alert">
                    {error}
                  </p>
                ) : null}
                <div>
                  <Button
                    type="submit"
                    variant="destructive"
                    className="min-h-[48px]"
                    disabled={justification.trim().length < 10}
                  >
                    Review soft delete
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-3 rounded-xl border border-[var(--alert)]/30 bg-[var(--danger-tint)] p-4">
                <p className="text-sm font-semibold text-[var(--ink)]">
                  Soft delete {detail.data?.title ?? selection.label}?
                </p>
                <p className="text-sm text-[var(--text-2)]">
                  The file disappears from every library and audience. This action cannot be undone from this
                  screen.
                </p>
                <div className="rounded-lg border border-[var(--border-c)] bg-[var(--panel)] px-3 py-2 text-sm">
                  <span className="text-xs text-muted-foreground">Justification</span>
                  <p className="break-words">{justification.trim()}</p>
                </div>
                {error ? (
                  <p className="text-sm text-[var(--danger-c)]" role="alert">
                    {error}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[48px]"
                    onClick={() => {
                      setConfirming(false);
                      setError("");
                    }}
                    disabled={overrideDelete.isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="min-h-[48px]"
                    onClick={() => void confirmDelete()}
                    disabled={overrideDelete.isPending}
                  >
                    {overrideDelete.isPending ? "Deleting…" : "Confirm soft delete"}
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <ResourcePicker label="Find a resource to soft delete" onSelect={choose} />
        )}
      </CardContent>
    </Card>
  );
}

type OverrideField = "title" | "description" | "tags" | "resourceType" | "audience" | "state";
type TouchedFields = Record<OverrideField, boolean>;

interface OverrideSnapshot {
  title: string;
  description: string;
  tagsText: string;
  resourceType: ResourceType;
  audience: ResourceAudience;
  state: ResourceState;
}

const EMPTY_TOUCHED: TouchedFields = {
  title: false,
  description: false,
  tags: false,
  resourceType: false,
  audience: false,
  state: false,
};

const parseTags = (value: string): string[] =>
  value
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);

const snapshotFromResource = (resource: {
  title: string;
  description: string | null;
  tags: string[];
  resourceType: ResourceType;
  audience: ResourceAudience;
  state: ResourceState;
}): OverrideSnapshot => ({
  title: resource.title,
  description: resource.description ?? "",
  tagsText: resource.tags.join(", "),
  resourceType: resource.resourceType,
  audience: resource.audience,
  state: resource.state,
});

const displayFieldValue = (field: OverrideField, value: unknown): string => {
  if (value === null || value === undefined || value === "") return "(empty)";
  if (field === "tags") {
    const tags = value as string[];
    return tags.length > 0 ? tags.join(", ") : "(none)";
  }
  if (field === "resourceType") return formatResourceType(value as string);
  if (field === "audience") return AUDIENCE_META[value as ResourceAudience].label;
  if (field === "state") return formatResourceState(value as string);
  return String(value);
};

const FIELD_LABELS: Record<OverrideField, string> = {
  title: "Title",
  description: "Description",
  tags: "Tags",
  resourceType: "Resource type",
  audience: "Audience",
  state: "State",
};

function OverrideUpdateCard() {
  const [selection, setSelection] = useState<ResourceSelection | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Platform override</CardTitle>
        <p className="text-xs text-muted-foreground">
          Exceptional governance path only. Pick a resource, review the before/after change, and record a
          mandatory justification. Every override writes an immutable audit entry.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {selection ? (
          <OverrideEditor
            key={selection.id}
            resourceId={selection.id}
            selection={selection}
            onChangeResource={() => setSelection(null)}
          />
        ) : (
          <ResourcePicker label="Find a resource to override" onSelect={setSelection} />
        )}
      </CardContent>
    </Card>
  );
}

function OverrideEditor({
  resourceId,
  selection,
  onChangeResource,
}: {
  resourceId: string;
  selection: ResourceSelection;
  onChangeResource: () => void;
}) {
  const detail = useResourceDetail(resourceId);
  const overrideUpdate = useOverrideResourceUpdate();
  const [baseline, setBaseline] = useState<OverrideSnapshot | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [resourceType, setResourceType] = useState<ResourceType | "">("");
  const [audience, setAudience] = useState<ResourceAudience | "">("");
  const [state, setState] = useState<ResourceState | "">("");
  const [justification, setJustification] = useState("");
  const [touched, setTouched] = useState<TouchedFields>(EMPTY_TOUCHED);
  const [error, setError] = useState("");

  const applySnapshot = (snapshot: OverrideSnapshot) => {
    setBaseline(snapshot);
    setTitle(snapshot.title);
    setDescription(snapshot.description);
    setTagsText(snapshot.tagsText);
    setResourceType(snapshot.resourceType);
    setAudience(snapshot.audience);
    setState(snapshot.state);
    setTouched(EMPTY_TOUCHED);
  };

  useEffect(() => {
    if (!detail.data || baseline) return;
    applySnapshot(snapshotFromResource(detail.data));
    // `baseline` guards against overwriting edits after the first hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data, baseline]);

  const markTouched = (field: OverrideField) => {
    setTouched((current) => (current[field] ? current : { ...current, [field]: true }));
  };

  const detailUnavailable = detail.isError && isNotFound(detail.error);
  const detailFailed = detail.isError && !detailUnavailable;
  const loadingDetail = detail.isPending;

  const patch: OverrideResourcePatch = {};
  if (baseline) {
    if (title.trim() !== baseline.title) patch.title = title.trim();
    const nextDescription = description.trim() ? description.trim() : null;
    const baselineDescription = baseline.description.trim() ? baseline.description.trim() : null;
    if (nextDescription !== baselineDescription) patch.description = nextDescription;
    const nextTags = parseTags(tagsText);
    const baselineTags = parseTags(baseline.tagsText);
    if (JSON.stringify(nextTags) !== JSON.stringify(baselineTags)) patch.tags = nextTags;
    if (resourceType && resourceType !== baseline.resourceType) patch.resourceType = resourceType;
    if (audience && audience !== baseline.audience) patch.audience = audience;
    if (state && state !== baseline.state) patch.state = state;
  } else {
    if (touched.title) patch.title = title.trim();
    if (touched.description) patch.description = description.trim() ? description.trim() : null;
    if (touched.tags) patch.tags = parseTags(tagsText);
    if (touched.resourceType && resourceType) patch.resourceType = resourceType;
    if (touched.audience && audience) patch.audience = audience;
    if (touched.state && state) patch.state = state;
  }

  const changedFields = Object.keys(patch) as OverrideField[];

  const validate = (): string | null => {
    const trimmedJustification = justification.trim();
    if (trimmedJustification.length < 10) {
      return "Add a justification of at least 10 characters (required for the audit log).";
    }
    if (trimmedJustification.length > 1000) {
      return "Keep the justification under 1000 characters.";
    }
    if (changedFields.length === 0) return "Change at least one resource field before applying an override.";
    if (patch.title !== undefined && (patch.title.length < 3 || patch.title.length > 200)) {
      return "Title must be between 3 and 200 characters.";
    }
    if (patch.description !== undefined && patch.description !== null && patch.description.length > 2000) {
      return "Description must be 2000 characters or fewer.";
    }
    if (patch.tags !== undefined) {
      if (patch.tags.length > 10) return "Add at most 10 tags.";
      if (patch.tags.some((tag) => tag.length > 32)) return "Each tag must be 32 characters or fewer.";
    }
    return null;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validate();
    if (validation) {
      setError(validation);
      return;
    }
    setError("");
    try {
      const result = await overrideUpdate.mutateAsync({
        id: resourceId,
        justification: justification.trim(),
        patch,
      });
      applySnapshot(snapshotFromResource(result.resource));
      setJustification("");
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  const baselineValue = (field: OverrideField): string => {
    if (!baseline) return "Unavailable (outside your read scope)";
    if (field === "title") return baseline.title || "(empty)";
    if (field === "description") return baseline.description.trim() ? baseline.description : "(empty)";
    if (field === "tags") return displayFieldValue("tags", parseTags(baseline.tagsText));
    return displayFieldValue(field, baseline[field]);
  };

  return (
    <div className="flex flex-col gap-4">
      <SelectedResourceRow selection={selection} title={detail.data?.title} onChange={onChangeResource} />

      {loadingDetail ? <LoadingState label="Loading current resource details…" /> : null}
      {detailFailed ? (
        <ErrorState
          title="Could not load resource details"
          description={getErrorMessage(detail.error)}
          onRetry={() => void detail.refetch()}
        />
      ) : null}
      {detailUnavailable ? (
        <NotFoundHint>
          Current details are not readable in your library, so the before/after comparison has no current-value
          column. Only fields you edit below are sent in the override.
        </NotFoundHint>
      ) : null}
      {detail.data ? <ResourceMeta detail={detail.data} /> : null}

      {loadingDetail || detailFailed ? null : (
        <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)} noValidate>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Title
              <input
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  markTouched("title");
                  setError("");
                }}
                maxLength={200}
                className="min-h-[48px] w-full rounded-full border border-[var(--control)] bg-[var(--app)] px-4 py-2 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                placeholder={baseline ? undefined : "Only edit if you want to override the title"}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Tags
              <input
                value={tagsText}
                onChange={(event) => {
                  setTagsText(event.target.value);
                  markTouched("tags");
                  setError("");
                }}
                className="min-h-[48px] w-full rounded-full border border-[var(--control)] bg-[var(--app)] px-4 py-2 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                placeholder="Comma-separated, up to 10 tags"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Description
            <textarea
              rows={3}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                markTouched("description");
                setError("");
              }}
              maxLength={2000}
              className="w-full rounded-xl border border-[var(--control)] bg-[var(--app)] px-4 py-3 text-sm text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
              placeholder="Description, or leave empty to clear it"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Resource type
              <select
                value={resourceType}
                onChange={(event) => {
                  setResourceType(event.target.value as ResourceType);
                  markTouched("resourceType");
                  setError("");
                }}
                className={SELECT_CLASS}
              >
                {resourceType === "" ? <option value="">Unchanged</option> : null}
                {RESOURCE_TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {formatResourceType(option)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Audience
              <select
                value={audience}
                onChange={(event) => {
                  setAudience(event.target.value as ResourceAudience);
                  markTouched("audience");
                  setError("");
                }}
                className={SELECT_CLASS}
              >
                {audience === "" ? <option value="">Unchanged</option> : null}
                {AUDIENCE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {AUDIENCE_META[option].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              State
              <select
                value={state}
                onChange={(event) => {
                  setState(event.target.value as ResourceState);
                  markTouched("state");
                  setError("");
                }}
                className={SELECT_CLASS}
              >
                {state === "" ? <option value="">Unchanged</option> : null}
                {STATE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {formatResourceState(option)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <label htmlFor="override-update-justification" className="text-sm font-medium text-[var(--ink)]">
                Justification
              </label>
              <span className="nk-tabular">{justification.trim().length} / 1000</span>
            </div>
            <textarea
              id="override-update-justification"
              rows={3}
              maxLength={1000}
              value={justification}
              onChange={(event) => {
                setJustification(event.target.value);
                setError("");
              }}
              className={FIELD_CLASS}
              placeholder="Why is this override necessary? (10–1000 characters)"
            />
          </div>

          {changedFields.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-xl border border-[var(--border-c)] bg-[var(--app)] p-4">
              <h3 className="text-sm font-semibold text-[var(--ink)]">Before / after</h3>
              <ul className="flex flex-col gap-3">
                {changedFields.map((field) => (
                  <li key={field} className="flex flex-col gap-1 text-sm">
                    <span className="font-medium text-[var(--ink)]">{FIELD_LABELS[field]}</span>
                    <span className="break-words whitespace-pre-wrap text-[var(--text-3)]">
                      Current: {baselineValue(field)}
                    </span>
                    <span className="break-words whitespace-pre-wrap text-[var(--ink)]">
                      New: {displayFieldValue(field, patch[field])}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Edit at least one field to see the before/after comparison.
            </p>
          )}

          {error ? (
            <p className="rounded-lg border border-[var(--alert)]/30 bg-[var(--danger-tint)] px-3 py-2 text-sm text-[var(--danger-c)]" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" className="min-h-[48px]" disabled={overrideUpdate.isPending || changedFields.length === 0}>
              {overrideUpdate.isPending ? "Applying…" : "Apply override"}
            </Button>
            <Button type="button" variant="ghost" className="min-h-[48px]" onClick={onChangeResource} disabled={overrideUpdate.isPending}>
              Choose another resource
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

function AuditLogCard() {
  const auditLogs = useAuditLogs(true);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Audit log</CardTitle>
      </CardHeader>
      <CardContent>
        {auditLogs.isPending ? <LoadingState label="Loading audit logs…" /> : null}
        {auditLogs.isError ? (
          <ErrorState title="Could not load audit logs" onRetry={() => void auditLogs.refetch()} />
        ) : null}
        {auditLogs.data?.length === 0 ? (
          <StatePanel
            variant="library"
            title="No audit entries"
            description="Governance actions and overrides will be recorded here."
          />
        ) : null}
        <ul className="flex flex-col gap-2">
          {auditLogs.data?.map((entry) => (
            <li key={entry.id} className="rounded-xl border border-[var(--border-c)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{entry.action}</p>
                <Badge variant="outline">{entry.targetType}</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground nk-tabular">
                {entry.actor.name} — {new Date(entry.createdAt).toLocaleString()}
              </p>
              {entry.justification ? <p className="mt-2 break-words text-sm">{entry.justification}</p> : null}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
