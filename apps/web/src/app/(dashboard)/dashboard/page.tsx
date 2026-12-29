"use client";

import Link from "next/link";
import {
  BadgeCheck,
  Bell,
  BookOpen,
  Building2,
  FileText,
  Flag,
  FolderOpen,
  Globe2,
  GraduationCap,
  History,
  Inbox,
  LayoutGrid,
  Scale,
  Send,
  ShieldAlert,
  Upload,
  UserCheck,
  UserCog,
  Users,
} from "lucide-react";
import { RequireAuth } from "@/components/auth-guard";
import { BookShelf, type BookShelfItem } from "@/components/book-shelf";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useFixedSemesters } from "@/features/academic/hooks";
import { useMe } from "@/features/auth/hooks/use-auth";
import { useOpenEscalationTotal, usePendingReportTotal } from "@/features/governance/hooks";
import { useModerationQueue } from "@/features/moderation/hooks";
import { useUnreadNotificationCount } from "@/features/notifications/hooks";
import { useMyResources, useResourceList } from "@/features/resources/hooks";
import type { ResourceListItem } from "@/features/resources/types";
import { useStudentVerifications } from "@/features/users/hooks";
import { getSpinePalette } from "@/lib/spine-palette";
import { cn } from "@/lib/utils";

const COVER_PALETTES = [
  { bg: "#C92F68", fg: "#FFFFFF" },
  { bg: "#0B7A5B", fg: "#FFFFFF" },
  { bg: "#2451E6", fg: "#FFFFFF" },
  { bg: "#17213A", fg: "#FFFFFF" },
] as const;

interface StatCardProps {
  href: string;
  count: number | string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "pink" | "amber" | "mint" | "cobalt";
}

function StatCard({ href, count, label, subtitle, icon: Icon, tone }: StatCardProps) {
  const styles = {
    pink: "bg-[#C92F68] text-white",
    amber: "bg-[#FFD98A] text-[#17213A]",
    mint: "bg-[#9FE3CB] text-[#17213A]",
    cobalt: "bg-[#2451E6] text-white",
  };
  return (
    <Link
      href={href}
      className={cn(
        "group flex min-h-[144px] flex-col justify-between rounded-[20px] p-5 transition-[transform,box-shadow] duration-[220ms] ease-[cubic-bezier(0.2,0,0,1)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-tile-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2",
        styles[tone],
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-display text-[38px] font-extrabold leading-none tracking-[-0.02em] tnum">
          {count}
        </span>
        <Icon className="size-6 shrink-0 opacity-90" aria-hidden="true" />
      </div>
      <div className="mt-4">
        <p className="text-[15px] font-bold leading-snug">{label}</p>
        <p className="mt-0.5 text-[13px] leading-snug opacity-85">{subtitle}</p>
      </div>
    </Link>
  );
}

interface QuickAccessItem {
  href: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  paletteIndex: number;
}

function QuickAccessList({ items }: { items: QuickAccessItem[] }) {
  return (
    <Panel className="p-5">
      <h2 className="font-display mb-4 text-[18px] font-bold leading-tight text-[var(--ink)]">
        Quick access
      </h2>
      <ul className="flex flex-col gap-1">
        {items.map((item) => {
          const Icon = item.icon;
          const palette = getSpinePalette(item.paletteIndex);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex items-center gap-3 rounded-[14px] p-2 transition-colors hover:bg-[var(--app)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
              >
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-[12px]"
                  style={{ backgroundColor: palette.tint, color: palette.iconFg }}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-bold text-[var(--ink)]">
                    {item.title}
                  </span>
                  <span className="block truncate text-[13px] text-[var(--text-3)]">
                    {item.description}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function FreshShelfPanel({
  items,
  loading,
  seeAllHref,
  emptyHref,
  emptyLabel,
}: {
  items: ResourceListItem[];
  loading: boolean;
  seeAllHref: string;
  emptyHref: string;
  emptyLabel: string;
}) {
  return (
    <Panel className="p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-display text-[19px] font-bold leading-tight text-[var(--ink)]">
          Fresh on your shelf
        </h2>
        <Link
          href={seeAllHref}
          className="text-[14px] font-semibold text-[var(--primary-c)] hover:underline"
        >
          See all
        </Link>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="status" aria-label="Loading recent resources">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="bs-skeleton aspect-[3/4] rounded-[12px]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-[16px] border border-dashed border-[var(--dashed)] bg-[var(--app)]/50 px-6 py-10 text-center">
          <BookOpen className="size-6 text-[var(--text-3)]" aria-hidden="true" />
          <p className="text-[15px] font-semibold text-[var(--ink)]">No files on your shelf yet</p>
          <p className="max-w-sm text-[14px] text-[var(--text-2)]">
            Uploaded or newly shared course files will appear here as book covers.
          </p>
          <Button asChild size="sm">
            <Link href={emptyHref}>{emptyLabel}</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {items.slice(0, 4).map((item, idx) => {
            const cover = COVER_PALETTES[idx % COVER_PALETTES.length]!;
            return (
              <Link
                key={item.id}
                href={`/resources/${item.id}`}
                className="group relative flex aspect-[3/4] flex-col justify-between overflow-hidden rounded-[12px] p-4 transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.2,0,0,1)] hover:-translate-y-1 hover:shadow-[var(--shadow-tile-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2"
                style={{ backgroundColor: cover.bg, color: cover.fg }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-black/15"
                />
                <p className="relative pl-1.5 font-display text-[17px] font-extrabold leading-[1.15] tracking-[-0.02em] line-clamp-4">
                  {item.title}
                </p>
                <p className="relative pl-1.5 truncate text-[12px] font-semibold opacity-90">
                  {item.course.name}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </Panel>
  );
}

function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

function DashboardContent() {
  const me = useMe();
  const user = me.data;
  const semesters = useFixedSemesters(Boolean(user));
  const isPlatformAdmin = user?.roles.some((role) => role.role === "PLATFORM_ADMIN") ?? false;
  const isSubAdmin = user?.roles.some((role) => role.role === "SUB_ADMIN") ?? false;
  const isCr = user?.roles.some((role) => role.role === "CR" || role.role === "CO_CR") ?? false;
  const isStudentOrTeacher = user?.type === "STUDENT" || user?.type === "TEACHER";

  const myResources = useMyResources();
  const reviewQueue = useModerationQueue("ALL", 1, Boolean(user && isCr), 1);
  const studentQueue = useStudentVerifications({ status: "PENDING_VERIFICATION" }, Boolean(user && isCr));
  const unreadAlerts = useUnreadNotificationCount(Boolean(user));
  const recentResources = useResourceList({ page: 1, pageSize: 4, sort: "newest" }, Boolean(user));

  if (!user) return null;

  const profile = user.profile;
  const college =
    profile?.kind === "student"
      ? profile.college.name
      : profile?.kind === "teacher"
        ? profile.college.name
        : "";
  const department =
    profile?.kind === "student"
      ? profile.department.name
      : profile?.kind === "teacher"
        ? profile.departments.map((item) => item.name).join(", ")
        : "";
  const session = profile?.kind === "student" ? profile.session.name : "";

  const shelfItems: BookShelfItem[] | undefined = semesters.data?.length
    ? semesters.data.slice(0, 8).map((sem, idx) => ({
        number: idx + 1,
        label: sem.name,
        href: `/semesters/${sem.id}`,
      }))
    : undefined;
  const primarySemester = semesters.data?.[0];

  const myItems = myResources.data ?? [];
  const approvedCount = myItems.filter((item) => item.state === "APPROVED").length;
  const inReviewCount = myItems.filter(
    (item) =>
      item.state === "PENDING" ||
      item.state === "IN_REVIEW" ||
      item.latestVersionState === "PENDING" ||
      item.latestVersionState === "IN_REVIEW",
  ).length;

  const shelfResources = recentResources.data?.items?.length
    ? recentResources.data.items
    : myItems.slice(0, 4);

  if (isPlatformAdmin) {
    const quickAccess: QuickAccessItem[] = [
      { href: "/admin/colleges", title: "Colleges", description: "Manage participating colleges", icon: Building2, paletteIndex: 0 },
      { href: "/admin/courses", title: "Courses", description: "Semester course catalog", icon: BookOpen, paletteIndex: 2 },
      { href: "/admin/sub-admins", title: "Sub Admins", description: "College administrators", icon: UserCog, paletteIndex: 3 },
      { href: "/admin/audit-log", title: "Audit log", description: "Traceable governance history", icon: History, paletteIndex: 4 },
    ];

    return (
      <div className="flex flex-col gap-5">
        <Panel className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-end">
          <div className="flex max-w-[540px] flex-col gap-3">
            <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[42px]">
              Welcome back, {firstName(user.name)}
            </h1>
            <p className="text-[16px] leading-[1.6] text-[var(--text-2)]">
              Platform Admin · Manage colleges, academic catalogs, and administrator access.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Button asChild>
                <Link href="/admin/colleges">Manage colleges</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/admin/audit-log">Audit log</Link>
              </Button>
            </div>
          </div>
          <BookShelf items={shelfItems} showRail />
        </Panel>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            href="/notifications"
            count={unreadAlerts.data ?? "—"}
            label="Unread alerts"
            subtitle="System notifications"
            icon={Bell}
            tone="pink"
          />
          <StatCard
            href="/admin/colleges"
            count={semesters.data?.length ?? "—"}
            label="Semesters"
            subtitle="Global catalog"
            icon={LayoutGrid}
            tone="amber"
          />
          <StatCard
            href="/admin/sub-admins"
            count={recentResources.data?.total ?? "—"}
            label="Accessible files"
            subtitle="Across NoteKoi"
            icon={FileText}
            tone="mint"
          />
          <StatCard
            href="/admin/audit-log"
            count="Log"
            label="Governance audit"
            subtitle="Inspect recent actions"
            icon={History}
            tone="cobalt"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <FreshShelfPanel
            items={shelfResources}
            loading={recentResources.isPending}
            seeAllHref="/search"
            emptyHref="/admin/colleges"
            emptyLabel="Manage colleges"
          />
          <QuickAccessList items={quickAccess} />
        </div>
      </div>
    );
  }

  if (isSubAdmin && profile?.kind === "teacher") {
    return (
      <SubAdminDashboard
        name={user.name}
        college={profile.college.name}
        shelfItems={shelfItems}
        shelfResources={shelfResources}
        loadingResources={recentResources.isPending}
        unreadAlerts={unreadAlerts.data}
        semesterCount={semesters.data?.length}
      />
    );
  }

  /* Student / CR / Teacher Dashboard */
  const quickAccess: QuickAccessItem[] = [
    ...(isCr
      ? [
          { href: "/review-queue", title: "Review queue", description: "Approve or return", icon: Inbox, paletteIndex: 3 },
          { href: "/admin/verifications", title: "Verifications", description: "Batch access", icon: BadgeCheck, paletteIndex: 1 },
          { href: "/students", title: "Students", description: "Your classmates", icon: Users, paletteIndex: 2 },
        ]
      : [
          { href: "/semesters", title: "Semesters", description: "Browse course notes", icon: LayoutGrid, paletteIndex: 0 },
          { href: "/my-uploads", title: "My uploads", description: "Track review status", icon: Upload, paletteIndex: 2 },
          { href: "/notifications", title: "Notifications", description: "Alerts and decisions", icon: Bell, paletteIndex: 3 },
        ]),
    {
      href: user.type === "TEACHER" ? "/published" : "/colleges",
      title: user.type === "TEACHER" ? "Published" : "Other departments",
      description: user.type === "TEACHER" ? "Shared with batches" : "Shared resources",
      icon: user.type === "TEACHER" ? Send : Globe2,
      paletteIndex: 0,
    },
  ];

  const subtitle = [college, department, session].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-5">
      {/* Row 1: Welcome panel + grounded Book Shelf */}
      <Panel className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-end">
        <div className="flex max-w-[520px] flex-col gap-3">
          <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[42px]">
            Welcome back, {firstName(user.name)}
          </h1>
          <p className="text-[16px] leading-[1.6] text-[var(--text-2)]">
            {primarySemester ? (
              <>
                Explore <strong className="font-semibold text-[var(--ink)]">{primarySemester.name}</strong>
                {subtitle ? ` · ${subtitle}` : ""}
              </>
            ) : (
              subtitle || "Your course library, organized by semester and course."
            )}
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button asChild>
              <Link href={user.type === "TEACHER" ? "/my-files" : "/upload"}>
                Upload a file
              </Link>
            </Button>
            {primarySemester ? (
              <Button asChild variant="secondary">
                <Link href={`/semesters/${primarySemester.id}`}>
                  Open {primarySemester.name}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>

        <BookShelf
          items={shelfItems}
          showRail
          activeIndex={primarySemester ? 0 : undefined}
        />
      </Panel>

      {/* Row 2: 4 bold colored stat cards (100% real API counts) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isCr ? (
          <>
            <StatCard
              href="/review-queue"
              count={reviewQueue.data?.total ?? "—"}
              label="Waiting for review"
              subtitle="Submissions in your scope"
              icon={Inbox}
              tone="pink"
            />
            <StatCard
              href="/students"
              count={studentQueue.data?.length ?? "—"}
              label="Classmates to verify"
              subtitle="They need batch access"
              icon={Users}
              tone="amber"
            />
          </>
        ) : (
          <>
            <StatCard
              href="/my-uploads"
              count={myResources.isPending ? "—" : inReviewCount}
              label="In review"
              subtitle="Waiting for CR decision"
              icon={Inbox}
              tone="pink"
            />
            <StatCard
              href="/notifications"
              count={unreadAlerts.data ?? "—"}
              label="Unread alerts"
              subtitle="Updates and decisions"
              icon={Bell}
              tone="amber"
            />
          </>
        )}

        <StatCard
          href="/my-uploads"
          count={myResources.isPending ? "—" : myItems.length}
          label="Your uploads"
          subtitle={
            myResources.isPending
              ? "Loading your uploads"
              : `${approvedCount} approved, ${inReviewCount} in review`
          }
          icon={Upload}
          tone="mint"
        />

        <StatCard
          href={primarySemester ? `/semesters/${primarySemester.id}` : "/semesters"}
          count={recentResources.data?.total ?? "—"}
          label="Available files"
          subtitle={
            semesters.data?.length
              ? `Across ${semesters.data.length} semesters`
              : "In your library"
          }
          icon={FileText}
          tone="cobalt"
        />
      </div>

      {/* Row 3: Fresh on your shelf + Quick access */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <FreshShelfPanel
          items={shelfResources}
          loading={recentResources.isPending && myResources.isPending}
          seeAllHref={user.type === "TEACHER" ? "/my-files" : "/search"}
          emptyHref={user.type === "TEACHER" ? "/my-files" : "/upload"}
          emptyLabel="Upload a file"
        />
        <QuickAccessList items={quickAccess} />
      </div>
    </div>
  );
}

function SubAdminDashboard({
  name,
  college,
  shelfItems,
  shelfResources,
  loadingResources,
  unreadAlerts,
  semesterCount,
}: {
  name: string;
  college: string;
  shelfItems?: BookShelfItem[];
  shelfResources: ResourceListItem[];
  loadingResources: boolean;
  unreadAlerts?: number;
  semesterCount?: number;
}) {
  const reports = usePendingReportTotal();
  const escalations = useOpenEscalationTotal();

  const quickAccess: QuickAccessItem[] = [
    { href: "/reports", title: "Reports", description: "Flagged resources", icon: Flag, paletteIndex: 3 },
    { href: "/teachers", title: "Teachers", description: "Verify college teachers", icon: GraduationCap, paletteIndex: 0 },
    { href: "/cr-co-cr", title: "CR and Co-CR", description: "Batch representatives", icon: UserCheck, paletteIndex: 2 },
    { href: "/admin/governance", title: "Governance", description: "College settings", icon: Scale, paletteIndex: 1 },
  ];

  return (
    <div className="flex flex-col gap-5">
      <Panel className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:flex-row lg:items-end">
        <div className="flex max-w-[540px] flex-col gap-3">
          <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[42px]">
            Welcome back, {firstName(name)}
          </h1>
          <p className="text-[16px] leading-[1.6] text-[var(--text-2)]">
            Sub Admin · {college}
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button asChild>
              <Link href="/reports">Review reports</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/teachers">Verify teachers</Link>
            </Button>
          </div>
        </div>
        <BookShelf items={shelfItems} showRail />
      </Panel>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          href="/reports"
          count={reports.data ?? "—"}
          label="Pending reports"
          subtitle="Flagged for review"
          icon={Flag}
          tone="pink"
        />
        <StatCard
          href="/reports"
          count={escalations.data ?? "—"}
          label="Open escalations"
          subtitle="Needs your decision"
          icon={ShieldAlert}
          tone="amber"
        />
        <StatCard
          href="/notifications"
          count={unreadAlerts ?? "—"}
          label="Unread alerts"
          subtitle="College updates"
          icon={Bell}
          tone="mint"
        />
        <StatCard
          href="/platform-files"
          count={semesterCount ?? "—"}
          label="Semesters"
          subtitle={college}
          icon={FolderOpen}
          tone="cobalt"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <FreshShelfPanel
          items={shelfResources}
          loading={loadingResources}
          seeAllHref="/platform-files"
          emptyHref="/my-files"
          emptyLabel="Open My files"
        />
        <QuickAccessList items={quickAccess} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <RequireAuth>
      <DashboardContent />
    </RequireAuth>
  );
}
