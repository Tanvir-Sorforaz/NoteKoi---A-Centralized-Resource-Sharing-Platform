"use client";

import { AnimatePresence, m } from "motion/react";
import { useTheme } from "next-themes";
import {
  BadgeCheck,
  BookOpen,
  Building2,
  CalendarRange,
  ChevronDown,
  Flag,
  FolderOpen,
  Globe2,
  GraduationCap,
  History,
  Home,
  Inbox,
  KeyRound,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Scale,
  Search,
  Send,
  ShieldAlert,
  Sun,
  Upload,
  UserCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ComponentType, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { NoteKoiLogo, NoteKoiWordmark } from "@/components/notekoi-logo";
import { useFixedSemesters } from "@/features/academic/hooks";
import { useLogout, useMe } from "@/features/auth/hooks/use-auth";
import { NotificationPopover } from "@/features/notifications/components/notification-popover";
import { motionTokens } from "@/lib/motion";
import { cn } from "@/lib/utils";

const AUTH_ROUTES = ["/login", "/register", "/verify-email", "/forgot-password", "/reset-password"];

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  active: boolean;
}

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase() || "U";
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const semesters = useFixedSemesters(Boolean(me.data));
  const logout = useLogout();
  const { resolvedTheme, setTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [themeReady, setThemeReady] = useState(false);
  const [search, setSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => setThemeReady(true), []);

  useEffect(() => {
    setDrawerOpen(false);
    setProfileOpen(false);
    setDropdownOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        setProfileOpen(false);
        setDropdownOpen(false);
        return;
      }
      if (
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isEditableTarget(event.target)
      ) {
        if (searchInputRef.current) {
          event.preventDefault();
          searchInputRef.current.focus();
        }
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
      if (!dropdownRef.current?.contains(event.target)) setDropdownOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  const isAuthPage = AUTH_ROUTES.some((route) => pathname === route);
  if (isAuthPage) {
    return (
      <main className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[var(--app)] px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-6 flex items-center justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app)]"
            aria-label="NoteKoi home"
          >
            <NoteKoiLogo className="size-7 shrink-0" />
            <NoteKoiWordmark />
          </Link>
        </div>
        {pathname === "/login" || pathname === "/register" ? (
          <m.div
            key={pathname}
            className="w-full"
            initial={{ opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={motionTokens.spring.indicator}
          >
            {children}
          </m.div>
        ) : (
          children
        )}
      </main>
    );
  }

  const user = me.data;

  /* Guest top-bar layout — single row, never wraps */
  if (!user) {
    return (
      <div className="bs-guest-shell">
        <header className="bs-header">
          <div className="bs-header-inner">
            <div className="flex h-[64px] flex-nowrap items-center gap-3">
              <Link
                href="/"
                className="inline-flex shrink-0 items-center gap-2 rounded-full px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
                aria-label="NoteKoi home"
              >
                <NoteKoiLogo className="size-7 shrink-0" />
                <NoteKoiWordmark />
              </Link>
              <span className="flex-1" />
              <nav className="hidden items-center gap-1 min-[1100px]:flex" aria-label="Public navigation">
                <Link
                  href="/search"
                  aria-current={pathname === "/search" ? "page" : undefined}
                  className={cn(
                    "bs-pill-link",
                    pathname === "/search" && "active bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]",
                  )}
                >
                  Browse
                </Link>
                <Link
                  href="/colleges"
                  aria-current={pathname.startsWith("/colleges") ? "page" : undefined}
                  className={cn(
                    "bs-pill-link",
                    pathname.startsWith("/colleges") && "active bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]",
                  )}
                >
                  Colleges
                </Link>
                <Link
                  href="/help"
                  aria-current={pathname === "/help" ? "page" : undefined}
                  className={cn(
                    "bs-pill-link",
                    pathname === "/help" && "active bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]",
                  )}
                >
                  Help
                </Link>
              </nav>
              <button
                type="button"
                className="bs-icon-btn"
                aria-label={themeReady && resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              >
                {themeReady && resolvedTheme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>
              <Link href="/login" className="bs-btn bs-btn-secondary hidden sm:inline-flex">
                Sign in
              </Link>
              <Link href="/register" className="bs-btn bs-btn-primary hidden sm:inline-flex">
                Create an account
              </Link>
              <button
                type="button"
                className="bs-icon-btn min-[1100px]:hidden"
                aria-label="Open menu"
                aria-expanded={drawerOpen}
                onClick={() => setDrawerOpen(true)}
              >
                <Menu className="size-5" />
              </button>
            </div>
          </div>
        </header>

        <AnimatePresence>
          {drawerOpen ? (
            <div className="fixed inset-0 z-50 min-[1100px]:hidden" role="dialog" aria-modal="true" aria-label="Guest navigation">
              <m.button
                type="button"
                aria-label="Close menu"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
                className="fixed inset-0 bg-[var(--backdrop)]"
                onClick={() => setDrawerOpen(false)}
              />
              <m.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 24 }}
                transition={{ duration: 0.28, ease: motionTokens.ease.out }}
                className="fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2 rounded-t-[20px] border-t border-[var(--border-c)] bg-[var(--panel)] p-5 shadow-[var(--shadow-elevated)]"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2">
                    <NoteKoiLogo className="size-7 shrink-0" />
                    <NoteKoiWordmark />
                  </span>
                  <button
                    type="button"
                    className="bs-icon-btn"
                    aria-label="Close menu"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <X className="size-5" />
                  </button>
                </div>
                <Link
                  href="/search"
                  className={cn(
                    "bs-sheet-link",
                    pathname === "/search" && "bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]",
                  )}
                  onClick={() => setDrawerOpen(false)}
                >
                  Browse public resources
                </Link>
                <Link
                  href="/colleges"
                  className={cn(
                    "bs-sheet-link",
                    pathname.startsWith("/colleges") && "bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]",
                  )}
                  onClick={() => setDrawerOpen(false)}
                >
                  Colleges
                </Link>
                <Link
                  href="/help"
                  className={cn(
                    "bs-sheet-link",
                    pathname === "/help" && "bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]",
                  )}
                  onClick={() => setDrawerOpen(false)}
                >
                  Help
                </Link>
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[var(--border-c)] pt-3">
                  <Link href="/login" className="bs-btn bs-btn-secondary w-full" onClick={() => setDrawerOpen(false)}>
                    Sign in
                  </Link>
                  <Link href="/register" className="bs-btn bs-btn-primary w-full" onClick={() => setDrawerOpen(false)}>
                    Create an account
                  </Link>
                </div>
              </m.div>
            </div>
          ) : null}
        </AnimatePresence>

        <main className="flex-1 min-w-0">
          <div className="bs-wrap">{children}</div>
        </main>
      </div>
    );
  }

  const profile = user.profile;
  const isPlatformAdmin = user.roles.some((role) => role.role === "PLATFORM_ADMIN");
  const isSubAdmin = user.roles.some((role) => role.role === "SUB_ADMIN");
  const isCr = user.roles.some((role) => role.role === "CR" || role.role === "CO_CR");
  const department =
    profile?.kind === "student"
      ? profile.department.name
      : profile?.kind === "teacher"
        ? profile.departments.map((item) => item.name).join(", ")
        : "";
  const session = profile?.kind === "student" ? profile.session.name : "";
  const sessionLabel = session.startsWith(`${department}, `)
    ? session.slice(department.length + 2)
    : session.startsWith(`${department} `)
      ? session.slice(department.length + 1)
      : session;
  const roleShort = isPlatformAdmin
    ? "Platform Admin"
    : isSubAdmin
      ? "Sub Admin"
      : isCr
        ? "CR"
        : user.type === "TEACHER"
          ? "Teacher"
          : "Student";
  const profileCaption = isPlatformAdmin
    ? "Platform Admin"
    : [roleShort, [department, sessionLabel].filter(Boolean).join(" ")].filter(Boolean).join(", ");

  const firstSemesterHref = semesters.data?.[0] ? `/semesters/${semesters.data[0].id}` : "/semesters";

  /* Single-row navigation — NO Search link, Moderate/Manage grouped in a dropdown */
  let primaryNav: NavItem[] = [];
  let dropdownNav: NavItem[] = [];
  let dropdownLabel = "";

  if (isPlatformAdmin) {
    primaryNav = [
      { href: "/dashboard", label: "Dashboard", icon: Home, active: pathname === "/dashboard" },
    ];
    dropdownLabel = "Manage";
    dropdownNav = [
      { href: "/admin/colleges", label: "Colleges", icon: Building2, active: pathname.startsWith("/admin/colleges") },
      { href: "/admin/departments", label: "Departments", icon: LayoutGrid, active: pathname.startsWith("/admin/departments") },
      { href: "/admin/sessions", label: "Sessions", icon: CalendarRange, active: pathname === "/admin/sessions" },
      { href: "/admin/courses", label: "Courses", icon: BookOpen, active: pathname.startsWith("/admin/courses") },
      { href: "/admin/sub-admins", label: "Sub Admins", icon: UserCog, active: pathname.startsWith("/admin/sub-admins") },
      { href: "/admin/verifications", label: "Verifications", icon: BadgeCheck, active: pathname === "/admin/verifications" },
      { href: "/admin/roles", label: "Roles", icon: KeyRound, active: pathname === "/admin/roles" },
      { href: "/admin/audit-log", label: "Audit log", icon: History, active: pathname.startsWith("/admin/audit-log") },
      { href: "/admin/governance", label: "Governance", icon: Scale, active: pathname === "/admin/governance" },
    ];
  } else if (isSubAdmin) {
    primaryNav = [
      { href: "/dashboard", label: "Dashboard", icon: Home, active: pathname === "/dashboard" },
      { href: "/my-files", label: "My files", icon: FolderOpen, active: pathname === "/my-files" },
      { href: "/published", label: "Published", icon: Send, active: pathname === "/published" },
      { href: "/platform-files", label: "Platform files", icon: Globe2, active: pathname === "/platform-files" },
    ];
    dropdownLabel = "Manage";
    dropdownNav = [
      { href: "/teachers", label: "Teachers", icon: GraduationCap, active: pathname === "/teachers" },
      { href: "/cr-co-cr", label: "CR and Co-CR", icon: UserCheck, active: pathname === "/cr-co-cr" },
      { href: "/reports", label: "Reports", icon: Flag, active: pathname === "/reports" },
      { href: "/admin/verifications", label: "Verifications", icon: BadgeCheck, active: pathname === "/admin/verifications" },
      { href: "/admin/roles", label: "Roles", icon: KeyRound, active: pathname === "/admin/roles" },
      { href: "/admin/governance", label: "Governance", icon: Scale, active: pathname === "/admin/governance" },
    ];
  } else if (user.type === "TEACHER") {
    primaryNav = [
      { href: "/dashboard", label: "Dashboard", icon: Home, active: pathname === "/dashboard" },
      { href: "/my-files", label: "My files", icon: FolderOpen, active: pathname === "/my-files" },
      { href: "/published", label: "Published", icon: Send, active: pathname === "/published" },
    ];
    if (isCr) {
      dropdownLabel = "Moderate";
      dropdownNav = [
        { href: "/review-queue", label: "Review queue", icon: Inbox, active: pathname === "/review-queue" },
        { href: "/admin/moderation", label: "Moderation", icon: ShieldAlert, active: pathname === "/admin/moderation" },
        { href: "/admin/verifications", label: "Verifications", icon: BadgeCheck, active: pathname === "/admin/verifications" },
        { href: "/admin/governance", label: "Governance", icon: Scale, active: pathname === "/admin/governance" },
      ];
    }
  } else {
    primaryNav = [
      { href: "/dashboard", label: "Dashboard", icon: Home, active: pathname === "/dashboard" },
      { href: firstSemesterHref, label: "Semesters", icon: LayoutGrid, active: pathname.startsWith("/semesters") || pathname.startsWith("/courses") },
      { href: "/colleges", label: "Other departments", icon: Globe2, active: pathname.startsWith("/colleges") },
      { href: "/my-uploads", label: "My uploads", icon: Upload, active: pathname === "/my-uploads" },
    ];
    if (isCr) {
      dropdownLabel = "Moderate";
      dropdownNav = [
        { href: "/review-queue", label: "Review queue", icon: Inbox, active: pathname === "/review-queue" },
        { href: "/admin/moderation", label: "Moderation", icon: ShieldAlert, active: pathname === "/admin/moderation" },
        { href: "/admin/verifications", label: "Verifications", icon: BadgeCheck, active: pathname === "/admin/verifications" },
        { href: "/students", label: "Students", icon: Users, active: pathname === "/students" },
        { href: "/admin/governance", label: "Governance", icon: Scale, active: pathname === "/admin/governance" },
      ];
    } else if (user.type === "STUDENT") {
      primaryNav.push({
        href: "/students",
        label: "Students",
        icon: Users,
        active: pathname === "/students",
      });
    }
  }

  const dropdownActive = dropdownNav.some((item) => item.active);

  const onLogout = async () => {
    try {
      await logout.mutateAsync();
      await queryClient.invalidateQueries();
      toast.success("Signed out");
      router.push("/login");
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--app)] text-[var(--ink)]">
      {/* Single-row sticky Blue Shelf top header — never wraps; collapses below 1100px */}
      <header className="bs-header">
        <div className="bs-header-inner">
          <div className="flex h-[64px] flex-nowrap items-center gap-2.5">
            <button
              type="button"
              className="bs-icon-btn min-[1100px]:hidden"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>

            <Link
              href="/dashboard"
              className="mr-1 inline-flex shrink-0 items-center gap-2 rounded-full px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]"
              aria-label="NoteKoi dashboard"
            >
              <NoteKoiLogo className="size-7 shrink-0" />
              <NoteKoiWordmark />
            </Link>

            {/* Primary single-row nav links + Moderate/Manage dropdown (>= 1100px) */}
            <nav className="hidden flex-nowrap items-center gap-1 min-[1100px]:flex" aria-label="Main navigation">
              {primaryNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={cn(
                    "bs-pill-link",
                    item.active && "bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]",
                  )}
                >
                  {item.label}
                </Link>
              ))}

              {dropdownNav.length > 0 ? (
                <div ref={dropdownRef} className="relative">
                  <button
                    type="button"
                    aria-expanded={dropdownOpen}
                    aria-haspopup="menu"
                    onClick={() => setDropdownOpen((v) => !v)}
                    className={cn(
                      "bs-pill-link",
                      dropdownActive && "bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)]",
                    )}
                  >
                    <span>{dropdownLabel}</span>
                    <ChevronDown className={cn("size-3.5 transition-transform", dropdownOpen && "rotate-180")} aria-hidden="true" />
                  </button>

                  <AnimatePresence>
                    {dropdownOpen ? (
                      <m.div
                        role="menu"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -6, scale: 0.97 }}
                        transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
                        className="absolute left-0 top-[calc(100%+8px)] z-60 w-56 rounded-[20px] border border-[var(--border-c)] bg-[var(--panel)] p-1.5 shadow-[var(--shadow-elevated)]"
                      >
                        {dropdownNav.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              role="menuitem"
                              aria-current={item.active ? "page" : undefined}
                              onClick={() => setDropdownOpen(false)}
                              className={cn(
                                "bs-menu-item",
                                item.active && "bg-[var(--active-nav-bg)] text-[var(--active-nav-fg)] hover:bg-[var(--active-nav-bg)]",
                              )}
                            >
                              <Icon className="size-4 shrink-0" aria-hidden="true" />
                              <span>{item.label}</span>
                            </Link>
                          );
                        })}
                      </m.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              ) : null}
            </nav>

            <span className="flex-1 min-w-0" />

            {/* Search field (desktop/tablet >= 640px) */}
            <form
              className="relative hidden w-[200px] shrink-0 sm:flex xl:w-[240px]"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                const query = search.trim();
                router.push(query ? `/search?q=${encodeURIComponent(query)}` : "/search");
              }}
            >
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--text-3)]"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                className="bs-search-input h-[40px] pl-10 pr-3 text-[13.5px]"
                aria-label="Search resources"
                placeholder="Search ( / )"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </form>

            {/* Mobile search icon — shown ONLY when search input is hidden (< 640px) */}
            <Link
              href="/search"
              className="bs-icon-btn sm:hidden"
              aria-label="Search resources"
            >
              <Search className="size-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              className="bs-icon-btn"
              aria-label={themeReady && resolvedTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            >
              {themeReady && resolvedTheme === "dark" ? (
                <Sun className="size-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="size-[18px]" aria-hidden="true" />
              )}
            </button>

            <NotificationPopover key={pathname} />

            {/* Account dropdown */}
            <div ref={profileRef} className="relative hidden shrink-0 sm:block">
              <button
                type="button"
                className="bs-profile-btn max-w-[190px]"
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                onClick={() => setProfileOpen((v) => !v)}
              >
                <span className="min-w-0 text-left">
                  <b className="block truncate text-[13px] font-semibold leading-tight text-[var(--ink)]">
                    {user.name}
                  </b>
                  <span className="block truncate text-[12px] leading-tight text-[var(--text-3)]">
                    {profileCaption}
                  </span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
              </button>

              <AnimatePresence>
                {profileOpen ? (
                  <m.div
                    role="menu"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
                    className="bs-profile-menu"
                  >
                    <div className="border-b border-[var(--border-c)] px-3 py-2">
                      <p className="truncate text-[13px] font-semibold text-[var(--ink)]">{user.name}</p>
                      <p className="truncate text-[12px] text-[var(--text-3)]">{profileCaption}</p>
                    </div>
                    <div className="py-1">
                      <Link href="/profile" role="menuitem" className="bs-menu-item" onClick={() => setProfileOpen(false)}>
                        Profile and settings
                      </Link>
                      <Link href="/notifications" role="menuitem" className="bs-menu-item" onClick={() => setProfileOpen(false)}>
                        Notifications
                      </Link>
                      <Link href="/help" role="menuitem" className="bs-menu-item" onClick={() => setProfileOpen(false)}>
                        Help
                      </Link>
                    </div>
                    <div className="border-t border-[var(--border-c)] pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        className="bs-menu-item w-full text-[var(--danger-c)]"
                        onClick={() => void onLogout()}
                      >
                        <LogOut className="size-4 shrink-0" aria-hidden="true" />
                        Log out
                      </button>
                    </div>
                  </m.div>
                ) : null}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Menu sheet for narrow viewports (< 1100px) */}
      <AnimatePresence>
        {drawerOpen ? (
          <div className="fixed inset-0 z-50 min-[1100px]:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <m.button
              type="button"
              aria-label="Close menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: motionTokens.duration.small, ease: motionTokens.ease.out }}
              className="fixed inset-0 bg-[var(--backdrop)]"
              onClick={() => setDrawerOpen(false)}
            />
            <m.aside
              initial={{ opacity: 0, y: 32 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 32 }}
              transition={{ duration: 0.28, ease: motionTokens.ease.out }}
              className="fixed inset-x-0 bottom-0 z-10 flex max-h-[85vh] flex-col overflow-hidden rounded-t-[20px] border-t border-[var(--border-c)] bg-[var(--panel)] shadow-[var(--shadow-elevated)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-c)] px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--primary-tint)] text-[13px] font-bold text-[var(--primary-c)]">
                    {initials(user.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-[var(--ink)]">{user.name}</p>
                    <p className="truncate text-[12px] text-[var(--text-3)]">{profileCaption}</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="bs-icon-btn"
                  aria-label="Close menu"
                  onClick={() => setDrawerOpen(false)}
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-y-auto px-4 py-3">
                <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
                  {primaryNav.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={item.active ? "page" : undefined}
                        className={cn("bs-sheet-link", item.active && "active")}
                        onClick={() => setDrawerOpen(false)}
                      >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                  {dropdownNav.length > 0 ? (
                    <>
                      <p className="mt-3 px-3 pb-1 text-[13px] font-semibold text-[var(--text-3)]">
                        {dropdownLabel}
                      </p>
                      {dropdownNav.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            aria-current={item.active ? "page" : undefined}
                            className={cn("bs-sheet-link", item.active && "active")}
                            onClick={() => setDrawerOpen(false)}
                          >
                            <Icon className="size-4 shrink-0" aria-hidden="true" />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </>
                  ) : null}
                  <div className="mt-3 border-t border-[var(--border-c)] pt-2">
                    <Link href="/profile" className="bs-sheet-link" onClick={() => setDrawerOpen(false)}>
                      Profile and settings
                    </Link>
                    <Link href="/help" className="bs-sheet-link" onClick={() => setDrawerOpen(false)}>
                      Help
                    </Link>
                    <button
                      type="button"
                      className="bs-sheet-link w-full text-[var(--danger-c)]"
                      onClick={() => void onLogout()}
                    >
                      <LogOut className="size-4 shrink-0" aria-hidden="true" />
                      <span>Log out</span>
                    </button>
                  </div>
                </nav>
              </div>
            </m.aside>
          </div>
        ) : null}
      </AnimatePresence>

      {/* Main page content */}
      <main className="flex-1 min-w-0">
        <div className="bs-wrap">{children}</div>
      </main>
    </div>
  );
}
