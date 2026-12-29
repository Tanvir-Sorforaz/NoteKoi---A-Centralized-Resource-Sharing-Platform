"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarRange,
  ChevronRight,
  History,
  Inbox,
  LayoutGrid,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
  type LucideIcon,
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import {
  useCollegeList,
  useCourseList,
  useDepartmentList,
  useSessionList,
} from "@/features/academic/hooks";
import {
  useAuditLogs,
  useOpenEscalationTotal,
  usePendingDeletionRequestTotal,
  usePendingReportTotal,
} from "@/features/governance/hooks";
import type { AuditLogItem } from "@/features/governance/types";
import { useRoles } from "@/features/users/hooks";
import styles from "./platform-admin-dashboard.module.css";

const rowStyle = (index: number) => ({ "--row-index": index }) as CSSProperties;

function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function humanize(value: string) {
  const words = value.replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function avatarInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

interface QueueCardProps {
  href: string;
  label: string;
  attentionText: string;
  clearText: string;
  count: number | undefined;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  icon: LucideIcon;
  tone: "escalations" | "reports" | "deletions";
  index: number;
}

function QueueCard({
  href,
  label,
  attentionText,
  clearText,
  count,
  loading,
  error,
  onRetry,
  icon: Icon,
  tone,
  index,
}: QueueCardProps) {
  const attention = !loading && !error && (count ?? 0) > 0;
  const meta = error
    ? "Couldn't load this queue"
    : loading
      ? "Checking queue…"
      : attention
        ? attentionText
        : clearText;

  return (
    <article
      className={styles.queueCard}
      data-attention={attention ? "true" : undefined}
      data-tone={tone}
      style={rowStyle(index)}
    >
      <Link href={href} className={styles.queueLink} aria-busy={loading}>
        <span className={styles.queueIcon} aria-hidden="true">
          <Icon />
        </span>
        <ArrowUpRight className={styles.queueArrow} aria-hidden="true" />
        <span className={styles.queueValue}>
          {loading ? (
            <span className={`${styles.valueSkeleton} bs-skeleton`} aria-hidden="true" />
          ) : error ? (
            "—"
          ) : (
            (count ?? 0)
          )}
        </span>
        <span className={styles.queueLabel}>{label}</span>
        <span className={styles.queueMeta}>{meta}</span>
      </Link>
      {error ? (
        <button type="button" className={styles.retryButton} onClick={onRetry}>
          <RefreshCw aria-hidden="true" />
          Retry
        </button>
      ) : null}
    </article>
  );
}

interface CoverageRowProps {
  href: string;
  label: string;
  meta: string;
  icon: LucideIcon;
  value: number;
  unit: string;
  loading: boolean;
  error: boolean;
  alert?: boolean;
  index: number;
}

function CoverageRow({
  href,
  label,
  meta,
  icon: Icon,
  value,
  unit,
  loading,
  error,
  alert = false,
  index,
}: CoverageRowProps) {
  return (
    <li className={styles.coverageItem} style={rowStyle(index)}>
      <Link href={href} className={styles.coverageRow} aria-busy={loading}>
        <span className={styles.rowIcon} aria-hidden="true">
          <Icon />
        </span>
        <span className={styles.rowCopy}>
          <span className={styles.rowLabel}>{label}</span>
          <span
            className={styles.rowMeta}
            data-alert={alert ? "true" : undefined}
            data-error={error ? "true" : undefined}
          >
            {meta}
          </span>
        </span>
        <span className={styles.rowMetric}>
          {loading ? (
            <span className={`${styles.rowSkeleton} bs-skeleton`} aria-hidden="true" />
          ) : (
            <span className={styles.rowValue}>{error ? "—" : value}</span>
          )}
          {!loading && !error ? <span className={styles.rowUnit}>{unit}</span> : null}
        </span>
        <ChevronRight className={styles.rowChevron} aria-hidden="true" />
      </Link>
    </li>
  );
}

function ActivityState({
  icon: Icon,
  title,
  description,
  action,
  tone,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  tone?: "error";
}) {
  return (
    <div className={styles.activityState} data-tone={tone}>
      <span className={styles.activityStateIconWrap} aria-hidden="true">
        <Icon className={styles.activityStateIcon} />
      </span>
      <p className={styles.activityStateTitle}>{title}</p>
      <p className={styles.activityStateDescription}>{description}</p>
      {action}
    </div>
  );
}

function ActivityList({ entries }: { entries: AuditLogItem[] }) {
  return (
    <ul className={styles.activityList} aria-label="Recent platform activity">
      {entries.map((entry, index) => (
        <li key={entry.id} className={styles.activityItem} style={rowStyle(index)}>
          <span className={styles.activityAvatar} aria-hidden="true">
            {avatarInitial(entry.actor.name)}
          </span>
          <div className={styles.activityContent}>
            <p className={styles.activityAction}>{humanize(entry.action)}</p>
            <p className={styles.activityMeta}>
              {entry.actor.name} · {humanize(entry.targetType)} ·{" "}
              <time dateTime={entry.createdAt} suppressHydrationWarning>
                {formatWhen(entry.createdAt)}
              </time>
            </p>
            {entry.justification ? (
              <p className={styles.activityNote}>{entry.justification}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PlatformAdminDashboard() {
  const colleges = useCollegeList({ status: "all" });
  const departments = useDepartmentList({ status: "all" });
  const sessions = useSessionList({ status: "all" });
  const courses = useCourseList({ status: "all" });
  const subAdmins = useRoles({ role: "SUB_ADMIN", limit: 100 });

  const reports = usePendingReportTotal();
  const escalations = useOpenEscalationTotal();
  const deletions = usePendingDeletionRequestTotal();
  const audit = useAuditLogs();

  const allColleges = colleges.data ?? [];
  const activeColleges = allColleges.filter((college) => college.isActive);
  const inactiveColleges = allColleges.length - activeColleges.length;

  const allDepartments = departments.data ?? [];
  const activeDepartments = allDepartments.filter((department) => department.isActive);
  const inactiveDepartments = allDepartments.length - activeDepartments.length;
  const unadoptedDepartments = activeDepartments.filter((department) => department.collegeCount === 0);
  const departmentsWithoutSessions = activeDepartments.filter((department) => department.sessionCount === 0);
  const departmentsWithoutCourses = activeDepartments.filter((department) => department.courseCount === 0);

  const allSessions = sessions.data ?? [];
  const activeSessions = allSessions.filter((session) => session.isActive);
  const inactiveSessions = allSessions.length - activeSessions.length;

  const allCourses = courses.data ?? [];
  const activeCourses = allCourses.filter((course) => course.isActive);
  const inactiveCourses = allCourses.length - activeCourses.length;

  const subAdminRows = subAdmins.data ?? [];
  const coveredCollegeIds = new Set(
    subAdminRows
      .map((assignment) => assignment.college?.id)
      .filter((id): id is string => Boolean(id)),
  );
  const uncoveredColleges = activeColleges.filter((college) => !coveredCollegeIds.has(college.id));

  const queueQueries = [escalations, reports, deletions];
  const queuesSettled = queueQueries.every((query) => query.isSuccess);
  const attentionTotal = queueQueries.reduce((total, query) => total + (query.data ?? 0), 0);

  const collegeMeta = colleges.isPending
    ? "Loading colleges…"
    : colleges.isError
      ? "Couldn't load colleges"
      : activeColleges.length === 0
        ? "No active colleges yet"
        : inactiveColleges > 0
          ? `${plural(inactiveColleges, "inactive college")}`
          : "All colleges are active";

  const subAdminMeta = subAdmins.isPending
    ? "Checking Sub Admin coverage…"
    : subAdmins.isError
      ? "Couldn't load Sub Admin assignments"
      : activeColleges.length === 0
        ? "Add a college to assign a Sub Admin"
        : uncoveredColleges.length === 0
          ? `All ${plural(activeColleges.length, "active college")} covered`
          : uncoveredColleges.length === 1
            ? "1 active college has no Sub Admin"
            : `${uncoveredColleges.length} active colleges have no Sub Admin`;

  const departmentMeta = departments.isPending
    ? "Loading departments…"
    : departments.isError
      ? "Couldn't load departments"
      : activeDepartments.length === 0
        ? "No active departments yet"
        : unadoptedDepartments.length > 0
          ? `${plural(unadoptedDepartments.length, "department")} not adopted by any college`
          : inactiveDepartments > 0
            ? `${plural(inactiveDepartments, "inactive department")}`
            : "Every department is adopted";

  const sessionMeta = sessions.isPending || departments.isPending
    ? "Checking session coverage…"
    : sessions.isError || departments.isError
      ? "Couldn't load session coverage"
      : activeDepartments.length === 0
        ? "Add a department to schedule sessions"
        : departmentsWithoutSessions.length > 0
          ? departmentsWithoutSessions.length === 1
            ? "1 active department has no sessions"
            : `${departmentsWithoutSessions.length} active departments have no sessions`
          : inactiveSessions > 0
            ? `${plural(inactiveSessions, "inactive session")}`
            : "Every active department has sessions";

  const courseMeta = courses.isPending || departments.isPending
    ? "Checking course coverage…"
    : courses.isError || departments.isError
      ? "Couldn't load course coverage"
      : activeDepartments.length === 0
        ? "Add a department to add courses"
        : departmentsWithoutCourses.length > 0
          ? departmentsWithoutCourses.length === 1
            ? "1 active department has no courses"
            : `${departmentsWithoutCourses.length} active departments have no courses`
          : inactiveCourses > 0
            ? `${plural(inactiveCourses, "inactive course")}`
            : "Every active department has courses";

  const academicError =
    colleges.isError ||
    departments.isError ||
    sessions.isError ||
    courses.isError ||
    subAdmins.isError;

  const retryAcademics = () => {
    if (colleges.isError) void colleges.refetch();
    if (departments.isError) void departments.refetch();
    if (sessions.isError) void sessions.refetch();
    if (courses.isError) void courses.refetch();
    if (subAdmins.isError) void subAdmins.refetch();
  };

  const recentActivity = (audit.data ?? []).slice(0, 5);

  return (
    <div className={styles.page}>
      <Panel className={styles.hero} aria-labelledby="platform-overview-heading">
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <span className={styles.heroEyebrow}>
              <ShieldCheck aria-hidden="true" />
              Platform operations
            </span>
            <h1 id="platform-overview-heading" className={styles.heroTitle}>
              Platform overview
            </h1>
            <p className={styles.heroDescription}>
              Governance queues, institution coverage, and recent changes across NoteKoi.
            </p>
            <div className={styles.heroActions}>
              <Button asChild>
                <Link href="/admin/governance">
                  <ShieldAlert aria-hidden="true" />
                  Open governance
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/admin/audit-log">
                  <History aria-hidden="true" />
                  Audit log
                </Link>
              </Button>
            </div>
          </div>

          <section className={styles.queuePanel} aria-labelledby="attention-heading">
            <div className={styles.queueHeader}>
              <h2 id="attention-heading" className={styles.queueHeading}>
                Needs attention
              </h2>
              {queuesSettled ? (
                <span
                  className={styles.queueStatus}
                  data-tone={attentionTotal > 0 ? "waiting" : "clear"}
                >
                  <span className={styles.queueStatusDot} aria-hidden="true" />
                  {attentionTotal > 0 ? `${attentionTotal} waiting` : "All clear"}
                </span>
              ) : null}
            </div>

            <div className={styles.queueGrid}>
              <QueueCard
                href="/admin/governance"
                label="Open escalations"
                attentionText="Waiting for your decision"
                clearText="No open escalations"
                count={escalations.data}
                loading={escalations.isPending}
                error={escalations.isError}
                onRetry={() => void escalations.refetch()}
                icon={ShieldAlert}
                tone="escalations"
                index={0}
              />
              <QueueCard
                href="/admin/governance"
                label="Pending reports"
                attentionText="Across all colleges"
                clearText="No pending reports"
                count={reports.data}
                loading={reports.isPending}
                error={reports.isError}
                onRetry={() => void reports.refetch()}
                icon={Inbox}
                tone="reports"
                index={1}
              />
              <QueueCard
                href="/admin/governance"
                label="Pending deletions"
                attentionText="Awaiting review"
                clearText="No pending requests"
                count={deletions.data}
                loading={deletions.isPending}
                error={deletions.isError}
                onRetry={() => void deletions.refetch()}
                icon={Trash2}
                tone="deletions"
                index={2}
              />
            </div>
          </section>
        </div>
      </Panel>

      <div className={styles.columns}>
        <Panel className={styles.coveragePanel} aria-labelledby="coverage-heading">
          <div className={styles.panelHeader}>
            <div>
              <h2 id="coverage-heading" className={styles.panelTitle}>
                Institution coverage
              </h2>
              <p className={styles.panelSubtitle}>
                Active setup and gaps across the academic hierarchy.
              </p>
            </div>
          </div>

          <ul className={styles.coverageList}>
            <CoverageRow
              href="/admin/colleges"
              label="Colleges"
              meta={collegeMeta}
              icon={Building2}
              value={activeColleges.length}
              unit="active"
              loading={colleges.isPending}
              error={colleges.isError}
              alert={!colleges.isPending && !colleges.isError && activeColleges.length === 0}
              index={0}
            />
            <CoverageRow
              href="/admin/sub-admins"
              label="Sub Admins"
              meta={subAdminMeta}
              icon={UserCog}
              value={subAdminRows.length}
              unit="assigned"
              loading={subAdmins.isPending}
              error={subAdmins.isError}
              alert={
                !subAdmins.isPending &&
                !subAdmins.isError &&
                activeColleges.length > 0 &&
                uncoveredColleges.length > 0
              }
              index={1}
            />
            <CoverageRow
              href="/admin/departments"
              label="Departments"
              meta={departmentMeta}
              icon={LayoutGrid}
              value={activeDepartments.length}
              unit="active"
              loading={departments.isPending}
              error={departments.isError}
              alert={
                !departments.isPending &&
                !departments.isError &&
                activeDepartments.length > 0 &&
                unadoptedDepartments.length > 0
              }
              index={2}
            />
            <CoverageRow
              href="/admin/sessions"
              label="Sessions"
              meta={sessionMeta}
              icon={CalendarRange}
              value={activeSessions.length}
              unit="active"
              loading={sessions.isPending}
              error={sessions.isError}
              alert={
                !sessions.isPending &&
                !departments.isPending &&
                !sessions.isError &&
                !departments.isError &&
                departmentsWithoutSessions.length > 0
              }
              index={3}
            />
            <CoverageRow
              href="/admin/courses"
              label="Courses"
              meta={courseMeta}
              icon={BookOpen}
              value={activeCourses.length}
              unit="active"
              loading={courses.isPending}
              error={courses.isError}
              alert={
                !courses.isPending &&
                !departments.isPending &&
                !courses.isError &&
                !departments.isError &&
                departmentsWithoutCourses.length > 0
              }
              index={4}
            />
          </ul>

          {academicError ? (
            <div className={styles.coverageFooter}>
              <span>Some institution data couldn&apos;t load.</span>
              <button type="button" className={styles.footerRetry} onClick={retryAcademics}>
                <RefreshCw aria-hidden="true" />
                Retry
              </button>
            </div>
          ) : null}
        </Panel>

        <Panel className={styles.activityPanel} aria-labelledby="activity-heading">
          <div className={styles.panelHeader}>
            <div>
              <h2 id="activity-heading" className={styles.panelTitle}>
                Recent platform activity
              </h2>
              <p className={styles.panelSubtitle}>Latest audited changes and decisions.</p>
            </div>
          </div>

          {audit.isPending ? (
            <div
              className={styles.activitySkeleton}
              role="status"
              aria-label="Loading recent platform activity"
            >
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className={styles.activitySkeletonRow}>
                  <span className={`${styles.skeletonAvatar} bs-skeleton`} aria-hidden="true" />
                  <span className={styles.skeletonLines} aria-hidden="true">
                    <span className={`${styles.skeletonTitle} bs-skeleton`} />
                    <span className={`${styles.skeletonMeta} bs-skeleton`} />
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {audit.isError ? (
            <ActivityState
              icon={ShieldAlert}
              tone="error"
              title="Couldn't load recent activity"
              description="The audit log is temporarily unavailable."
              action={
                <Button
                  type="button"
                  variant="outline"
                  className="mt-2 min-h-[48px]"
                  onClick={() => void audit.refetch()}
                >
                  Retry
                </Button>
              }
            />
          ) : null}

          {audit.isSuccess && recentActivity.length === 0 ? (
            <ActivityState
              icon={History}
              title="No platform activity recorded yet"
              description="Catalog, role, and governance changes will appear here as they happen."
            />
          ) : null}

          {audit.isSuccess && recentActivity.length > 0 ? (
            <ActivityList entries={recentActivity} />
          ) : null}

          <div className={styles.activityFooter}>
            <Link href="/admin/audit-log" className={styles.activityFooterLink}>
              Open full audit log
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
