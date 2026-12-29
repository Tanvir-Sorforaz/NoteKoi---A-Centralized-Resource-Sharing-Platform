"use client";

import { AnimatePresence, m } from "motion/react";
import { ArrowLeft, Download, ExternalLink, FileText, Flag, History, Link2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { StatePanel } from "@/components/state-panel";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
  Panel,
} from "@/components/ui/panel";
import { useMe } from "@/features/auth/hooks/use-auth";
import { useFileResourceReport, useRequestResourceDeletion } from "@/features/governance/hooks";
import { getErrorMessage } from "@/lib/api";
import { env } from "@/lib/env";
import { motionTokens } from "@/lib/motion";
import {
  AUDIENCE_META,
  fileTileMeta,
  formatFileSize,
  formatResourceState,
  formatResourceType,
} from "../format";
import { useResourceDetail, useResourceList } from "../hooks";
import type { ResourceState, ResourceVersionState } from "../types";

const COVER_PALETTES = [
  { bg: "#C92F68", fg: "#FFFFFF" },
  { bg: "#2451E6", fg: "#FFFFFF" },
  { bg: "#0B7A5B", fg: "#FFFFFF" },
  { bg: "#17213A", fg: "#FFFFFF" },
] as const;

const stateColor = (state: ResourceState | ResourceVersionState) => {
  if (state === "APPROVED") return "text-[var(--success-c)]";
  if (state === "REJECTED" || state === "DELETED") return "text-[var(--danger-c)]";
  if (state === "PENDING" || state === "IN_REVIEW") return "text-[var(--warning-c)]";
  return "text-[var(--text-2)]";
};

const stateTone = (state: ResourceState | ResourceVersionState) => {
  if (state === "APPROVED") return "success" as const;
  if (state === "REJECTED" || state === "DELETED") return "danger" as const;
  if (state === "PENDING" || state === "IN_REVIEW") return "warning" as const;
  return "neutral" as const;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

export function ResourceDetailPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const resource = useResourceDetail(params.id);
  const courseIdParam = searchParams.get("courseId");
  const backHref = courseIdParam ? `/courses/${encodeURIComponent(courseIdParam)}` : "/courses";

  const me = useMe();
  const fileReport = useFileResourceReport();
  const requestDeletion = useRequestResourceDeletion();
  const [reportReason, setReportReason] = useState("");
  const [deletionReason, setDeletionReason] = useState("");
  const [showReport, setShowReport] = useState(false);
  const [showDeletion, setShowDeletion] = useState(false);

  const activeCourseId = resource.data?.courseId ?? courseIdParam ?? "";
  const relatedQuery = useResourceList(
    { courseId: activeCourseId, page: 1, pageSize: 4, sort: "newest" },
    Boolean(activeCourseId),
  );

  if (resource.isPending) {
    return (
      <div className="flex flex-col gap-5">
        <div className="bs-skeleton h-5 w-36" />
        <div className="bs-skeleton h-[170px] w-full rounded-[20px]" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
          <div className="bs-skeleton h-[520px] rounded-[20px]" />
          <div className="bs-skeleton h-[340px] rounded-[20px]" />
        </div>
      </div>
    );
  }

  if (resource.isError) {
    return (
      <div className="mx-auto w-full max-w-[720px]">
        <StatePanel
          variant="restricted"
          title="Resource unavailable"
          description="This resource may not exist or may not be visible to your account."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button asChild variant="secondary">
                <Link href={backHref}>Back to courses</Link>
              </Button>
              <Button type="button" onClick={() => void resource.refetch()}>
                Try again
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const data = resource.data;
  const currentVersion = data.versions.find((version) => version.id === data.currentVersionId);
  const sortedVersions = [...data.versions].sort((a, b) => b.versionNo - a.versionNo);
  const downloadHref = `${env.apiBaseUrl}/resources/${encodeURIComponent(data.id)}/download`;
  const audience = AUDIENCE_META[data.audience];
  const mime = (currentVersion?.mimeType ?? data.mimeType ?? "").toLowerCase();
  const tile = fileTileMeta(currentVersion?.mimeType ?? data.mimeType);
  const isPdf = mime.includes("pdf") || data.title.toLowerCase().endsWith(".pdf");
  const isImage = mime.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(data.title);

  const relatedItems = (relatedQuery.data?.items ?? [])
    .filter((item) => item.id !== data.id)
    .slice(0, 2);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy link");
    }
  };

  const submitReport = async () => {
    if (reportReason.trim().length < 10) {
      toast.error("Explain the issue in at least 10 characters");
      return;
    }
    try {
      await fileReport.mutateAsync({ resourceId: data.id, reason: reportReason.trim() });
      setReportReason("");
      setShowReport(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const submitDeletion = async () => {
    const isApproved = data.state === "APPROVED";
    if (isApproved && deletionReason.trim().length < 10) {
      toast.error("Explain the deletion request in at least 10 characters");
      return;
    }
    try {
      await requestDeletion.mutateAsync({
        resourceId: data.id,
        ...(isApproved ? { reason: deletionReason.trim() } : {}),
      });
      setDeletionReason("");
      setShowDeletion(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const isOwner = Boolean(me.data && me.data.id === data.uploader.id);
  const canReport = Boolean(me.data && data.state === "APPROVED" && data.audience !== "PRIVATE");

  const detailRows: Array<[string, string]> = [
    ["Course", data.course.name],
    ["Department", data.department.name],
    ...(data.session?.name ? ([["Batch", data.session.name]] as Array<[string, string]>) : []),
    ...(data.college?.name ? ([["College", data.college.name]] as Array<[string, string]>) : []),
    ["Uploaded by", data.uploader.name],
    ["Date added", formatDate(data.createdAt)],
    ...(currentVersion ? ([["Version", String(currentVersion.versionNo)]] as Array<[string, string]>) : []),
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Back link */}
      <Link
        href={backHref}
        className="inline-flex min-h-[36px] w-fit items-center gap-1.5 text-[14px] font-semibold text-[var(--primary-c)] hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to {data.course.name}
      </Link>

      {/* Hero header panel with book cover thumbnail */}
      <Panel className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center min-w-0">
          {/* Book cover thumbnail */}
          <div
            className="relative flex aspect-[3/4] w-[112px] shrink-0 flex-col justify-between overflow-hidden rounded-[12px] p-3.5 text-white"
            style={{ backgroundColor: COVER_PALETTES[0].bg }}
            aria-hidden="true"
          >
            <span className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-black/15" />
            <p className="relative pl-1 font-display text-[14px] font-extrabold leading-[1.15] line-clamp-4">
              {data.title}
            </p>
            <p className="relative pl-1 text-[11px] font-semibold opacity-90">
              {tile.label}
            </p>
          </div>

          {/* Title, description & single calm dot-separated metadata line */}
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="font-display text-[28px] font-extrabold leading-[1.08] tracking-[-0.02em] text-[var(--ink)] sm:text-[38px]">
              {data.title}
            </h1>
            {data.description ? (
              <p className="max-w-xl text-[15px] leading-relaxed text-[var(--text-2)]">
                {data.description}
              </p>
            ) : null}
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-[var(--text-3)] tnum">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${stateColor(data.state)}`}>
                <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                {formatResourceState(data.state)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{audience.label}</span>
              <span aria-hidden="true">·</span>
              <span>{formatResourceType(data.resourceType)}</span>
              {currentVersion ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatFileSize(currentVersion.sizeBytes)}</span>
                </>
              ) : null}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <Button type="button" variant="secondary" onClick={() => void copyLink()}>
            <Link2 className="size-4" aria-hidden="true" />
            Copy link
          </Button>
          {currentVersion ? (
            <Button asChild>
              <a href={downloadHref}>
                <Download className="size-4" aria-hidden="true" />
                Download
              </a>
            </Button>
          ) : null}
        </div>
      </Panel>

      {/* Main 2-column body: Preview on left, Details + More from this course + Actions on right */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
        {/* Left: Preview panel */}
        <Panel className="flex flex-col">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-c)] px-5 py-3.5">
            <h2 className="text-[15px] font-bold text-[var(--ink)]">Preview</h2>
            <div className="flex items-center gap-3 text-[13px] text-[var(--text-3)]">
              <span className="tnum">
                {currentVersion ? `Version ${currentVersion.versionNo} · ${tile.label}` : tile.label}
              </span>
              {currentVersion && (isPdf || isImage) ? (
                <a
                  href={downloadHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--primary-c)] hover:underline"
                >
                  Open
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="bg-[var(--app)] p-4 sm:p-6">
            {!currentVersion ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-[var(--dashed)] bg-[var(--panel)] p-8 text-center">
                <FileText className="size-8 text-[var(--text-3)]" aria-hidden="true" />
                <p className="text-[15px] font-semibold text-[var(--ink)]">No file available to preview</p>
              </div>
            ) : isPdf ? (
              <div className="overflow-hidden rounded-[12px] border border-[var(--border-c)] bg-[var(--panel)]">
                <iframe
                  src={downloadHref}
                  title={`Preview of ${data.title}`}
                  className="h-[640px] w-full border-0 bg-white"
                />
              </div>
            ) : isImage ? (
              <div className="flex justify-center overflow-hidden rounded-[12px] border border-[var(--border-c)] bg-[var(--panel)] p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={downloadHref}
                  alt={data.title}
                  className="max-h-[640px] w-auto rounded-[8px] object-contain"
                />
              </div>
            ) : (
              <div className="flex min-h-[380px] flex-col items-center justify-center gap-3 rounded-[16px] border border-dashed border-[var(--dashed)] bg-[var(--panel)] p-8 text-center">
                <span className="inline-flex h-12 min-w-[64px] items-center justify-center rounded-[12px] border border-[var(--control)] bg-[var(--app)] px-3 text-[13px] font-extrabold uppercase text-[var(--ink)]">
                  {tile.label}
                </span>
                <p className="font-display text-[20px] font-bold text-[var(--ink)]">
                  Preview not available for {tile.label} files
                </p>
                <p className="max-w-sm text-[14px] text-[var(--text-2)]">
                  Download this file to view it in PowerPoint, Word, or your preferred reader.
                </p>
                <Button asChild className="mt-1">
                  <a href={downloadHref}>
                    <Download className="size-4" aria-hidden="true" />
                    Download {tile.label}
                  </a>
                </Button>
              </div>
            )}
          </div>
        </Panel>

        {/* Right sidebar: Details, More from this course, Governance buttons */}
        <div className="flex flex-col gap-5">
          {/* Details card */}
          <Panel className="p-5">
            <h2 className="font-display mb-4 text-[18px] font-bold text-[var(--ink)]">Details</h2>
            <dl className="flex flex-col gap-3">
              {detailRows.map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 text-[14px]">
                  <dt className="shrink-0 text-[var(--text-3)]">{label}</dt>
                  <dd className="min-w-0 truncate text-right font-semibold text-[var(--ink)] tnum">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            {data.tags.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-x-2 gap-y-1 border-t border-[var(--border-c)] pt-3.5 text-[13px] text-[var(--text-3)]">
                {data.tags.map((tag) => (
                  <span key={tag}>#{tag}</span>
                ))}
              </div>
            ) : null}
          </Panel>

          {/* More from this course (real API results only) */}
          {relatedItems.length > 0 ? (
            <Panel className="p-5">
              <h2 className="font-display mb-4 text-[18px] font-bold text-[var(--ink)]">
                More from this course
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {relatedItems.map((item, idx) => {
                  const palette = COVER_PALETTES[(idx + 1) % COVER_PALETTES.length]!;
                  return (
                    <Link
                      key={item.id}
                      href={`/resources/${item.id}?courseId=${encodeURIComponent(data.courseId)}`}
                      className="relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-[12px] p-3.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-tile-hover)]"
                      style={{ backgroundColor: palette.bg, color: palette.fg }}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-black/15"
                      />
                      <p className="relative pl-1 font-display text-[15px] font-extrabold leading-[1.15] line-clamp-3">
                        {item.title}
                      </p>
                      <p className="relative pl-1 truncate text-[12px] font-semibold opacity-90">
                        {formatResourceType(item.resourceType)}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </Panel>
          ) : null}

          {/* Governance pill buttons row (matches screenshot placement) */}
          {canReport || isOwner ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2.5">
                {canReport ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setShowReport((v) => !v);
                      setShowDeletion(false);
                    }}
                  >
                    <Flag className="size-4" aria-hidden="true" />
                    Report
                  </Button>
                ) : null}
                {isOwner ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-1 text-[var(--alert)] hover:border-[var(--alert)] hover:bg-[var(--danger-tint)]"
                    onClick={() => {
                      setShowDeletion((v) => !v);
                      setShowReport(false);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Request deletion
                  </Button>
                ) : null}
              </div>

              <AnimatePresence initial={false}>
                {showReport ? (
                  <m.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
                    className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="report-reason" className="text-[14px] font-semibold text-[var(--ink)]">
                        Reason
                      </label>
                      <span className="text-[13px] text-[var(--text-3)] tnum">
                        {reportReason.trim().length} / 1000
                      </span>
                    </div>
                    <textarea
                      id="report-reason"
                      rows={3}
                      maxLength={1000}
                      value={reportReason}
                      onChange={(event) => setReportReason(event.target.value)}
                      placeholder="Explain the issue (at least 10 characters)."
                      className="w-full rounded-[14px] border border-[var(--control)] bg-[var(--app)] px-3.5 py-2.5 text-[14px] text-[var(--ink)] placeholder:text-[var(--text-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                    />
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setShowReport(false)}>
                        Cancel
                      </Button>
                      <Button type="button" size="sm" disabled={fileReport.isPending} onClick={() => void submitReport()}>
                        {fileReport.isPending ? "Sending…" : "Send report"}
                      </Button>
                    </div>
                  </m.div>
                ) : null}

                {showDeletion ? (
                  <m.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
                    className="flex flex-col gap-3 rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] p-4"
                  >
                    {data.state === "APPROVED" ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="deletion-reason" className="text-[14px] font-semibold text-[var(--ink)]">
                            Reason
                          </label>
                          <span className="text-[13px] text-[var(--text-3)] tnum">
                            {deletionReason.trim().length} / 500
                          </span>
                        </div>
                        <textarea
                          id="deletion-reason"
                          rows={3}
                          maxLength={500}
                          value={deletionReason}
                          onChange={(event) => setDeletionReason(event.target.value)}
                          placeholder="Why should this file be removed?"
                          className="w-full rounded-[14px] border border-[var(--control)] bg-[var(--app)] px-3.5 py-2.5 text-[14px] text-[var(--ink)] placeholder:text-[var(--text-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                        />
                      </>
                    ) : (
                      <p className="text-[14px] text-[var(--text-2)]">
                        Pending uploads are canceled immediately. Uploads already under review are flagged for moderator confirmation.
                      </p>
                    )}
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setShowDeletion(false)}>
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={requestDeletion.isPending}
                        onClick={() => void submitDeletion()}
                      >
                        {requestDeletion.isPending ? "Requesting…" : "Confirm"}
                      </Button>
                    </div>
                  </m.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : null}
        </div>
      </div>

      {/* Version history table (shown when multiple versions exist) */}
      {sortedVersions.length > 1 ? (
        <Panel>
          <div className="flex items-center gap-2 border-b border-[var(--border-c)] px-6 py-4">
            <History className="size-4 text-[var(--text-3)]" aria-hidden="true" />
            <h2 className="font-display text-[18px] font-bold text-[var(--ink)]">Version history</h2>
          </div>
          <DataTable className="min-w-[420px]">
            <DataTableHead>
              <tr>
                <DataTableHeaderCell>Version</DataTableHeaderCell>
                <DataTableHeaderCell>Status</DataTableHeaderCell>
                <DataTableHeaderCell>Date</DataTableHeaderCell>
                <DataTableHeaderCell className="text-right">Size</DataTableHeaderCell>
              </tr>
            </DataTableHead>
            <DataTableBody>
              {sortedVersions.map((version) => {
                const isCurrent = version.id === data.currentVersionId;
                return (
                  <DataTableRow key={version.id}>
                    <DataTableCell className="font-semibold text-[var(--ink)] tnum">
                      <span className="inline-flex items-center gap-2">
                        <span>Version {version.versionNo}</span>
                        {isCurrent ? <Chip tone="primary">Current</Chip> : null}
                      </span>
                    </DataTableCell>
                    <DataTableCell>
                      <Chip tone={stateTone(version.state)} dot>
                        {formatResourceState(version.state)}
                      </Chip>
                    </DataTableCell>
                    <DataTableCell className="text-[var(--text-2)] tnum">
                      {formatDate(version.createdAt)}
                    </DataTableCell>
                    <DataTableCell className="text-right text-[var(--text-2)] tnum">
                      {formatFileSize(version.sizeBytes)}
                    </DataTableCell>
                  </DataTableRow>
                );
              })}
            </DataTableBody>
          </DataTable>
        </Panel>
      ) : null}
    </div>
  );
}
