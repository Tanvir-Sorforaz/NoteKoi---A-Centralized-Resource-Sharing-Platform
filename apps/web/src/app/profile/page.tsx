"use client";

import { ChevronRight, HelpCircle, Monitor, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/auth-guard";
import { PageHeader } from "@/components/page-header";
import { Chip } from "@/components/ui/chip";
import { Panel } from "@/components/ui/panel";
import { useMe } from "@/features/auth/hooks/use-auth";
import { cn } from "@/lib/utils";

const formatSentence = (value: string) => {
  const lower = value.replaceAll("_", " ").toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
};

function ProfileContent() {
  const { data: user } = useMe();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!user) return null;

  const profile = user.profile;
  const academicRows: Array<[string, string]> =
    profile?.kind === "student"
      ? [
          ["College", profile.college.name],
          ["Department", profile.department.name],
          ["Session", profile.session.name],
          ["Registration number", profile.regNo],
        ]
      : profile?.kind === "teacher"
        ? [
            ["College", profile.college.name],
            [
              "Departments",
              profile.departments.map((department) => department.name).join(", ") || "None assigned",
            ],
          ]
        : [];

  const accountRows: Array<[string, string]> = [
    ["Email", user.email],
    ["Email verification", user.emailVerifiedAt ? "Verified" : "Not verified"],
    ["Account status", formatSentence(user.accountStatus)],
  ];

  const isVerified = profile?.verificationStatus === "ACTIVE";
  const currentTheme = mounted ? (theme ?? "system") : "system";
  const themeOptions = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: Monitor },
  ] as const;

  const initial = user.name.trim().charAt(0).toUpperCase() || "U";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Profile and settings"
        description="Your account details, academic profile, and display preference."
      />

      {/* Identity Hero Panel */}
      <Panel className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 min-w-0">
          <span
            className="grid size-16 shrink-0 place-items-center rounded-full bg-[var(--primary-tint)] font-display text-[26px] font-extrabold text-[var(--primary-c)]"
            aria-hidden="true"
          >
            {initial}
          </span>
          <div className="min-w-0">
            <h2 className="font-display truncate text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--ink)]">
              {user.name}
            </h2>
            <p className="mt-0.5 truncate text-[15px] text-[var(--text-2)]">{user.email}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {profile ? (
            <Chip tone={isVerified ? "success" : "warning"} dot>
              {isVerified ? "Verified" : formatSentence(profile.verificationStatus)}
            </Chip>
          ) : null}
          {user.roles.map((role) => (
            <Chip key={role.role} tone="neutral">
              {role.role.replaceAll("_", " ")}
            </Chip>
          ))}
        </div>
      </Panel>

      {/* Balanced 2-column Apple-Settings layout */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left: Grouped Account & Academic rows */}
        <div className="flex flex-col gap-5">
          {academicRows.length > 0 ? (
            <Panel>
              <div className="border-b border-[var(--border-c)] px-6 py-4">
                <h2 className="font-display text-[18px] font-bold text-[var(--ink)]">
                  Academic profile
                </h2>
              </div>
              <dl className="divide-y divide-[var(--border-c)]">
                {academicRows.map(([label, value]) => (
                  <div
                    key={label}
                    className="flex flex-col justify-between gap-1 px-6 py-4 sm:flex-row sm:items-center sm:gap-4"
                  >
                    <dt className="text-[14px] text-[var(--text-3)]">{label}</dt>
                    <dd className="text-[15px] font-semibold text-[var(--ink)] sm:text-right tnum">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Panel>
          ) : null}

          <Panel>
            <div className="border-b border-[var(--border-c)] px-6 py-4">
              <h2 className="font-display text-[18px] font-bold text-[var(--ink)]">
                Account
              </h2>
            </div>
            <dl className="divide-y divide-[var(--border-c)]">
              {accountRows.map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-col justify-between gap-1 px-6 py-4 sm:flex-row sm:items-center sm:gap-4"
                >
                  <dt className="text-[14px] text-[var(--text-3)]">{label}</dt>
                  <dd className="text-[15px] font-semibold text-[var(--ink)] sm:text-right">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>

        {/* Right: Appearance segmented control + Help & support */}
        <div className="flex flex-col gap-5">
          <Panel className="p-6">
            <h2 className="font-display text-[18px] font-bold text-[var(--ink)]">Appearance</h2>
            <p className="mt-1 text-[14px] text-[var(--text-2)]">
              Choose how NoteKoi looks on this device.
            </p>

            <div
              className="mt-4 grid grid-cols-3 gap-1 rounded-full border border-[var(--border-c)] bg-[var(--app)] p-1"
              role="radiogroup"
              aria-label="Color theme"
            >
              {themeOptions.map((option) => {
                const Icon = option.icon;
                const active = currentTheme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setTheme(option.id)}
                    className={cn(
                      "inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-c)]",
                      active
                        ? "bg-[var(--panel)] text-[var(--ink)] ring-1 ring-[var(--border-c)]"
                        : "text-[var(--text-2)] hover:text-[var(--ink)]",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="border-b border-[var(--border-c)] px-6 py-4">
              <h2 className="font-display text-[18px] font-bold text-[var(--ink)]">Support</h2>
            </div>
            <Link
              href="/help"
              className="flex items-center justify-between gap-3 px-6 py-4 transition-colors hover:bg-[var(--app)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary-c)]"
            >
              <span className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[var(--primary-tint)] text-[var(--primary-c)]">
                  <HelpCircle className="size-4" aria-hidden="true" />
                </span>
                <span className="text-[14px] font-semibold text-[var(--ink)]">
                  Get help using NoteKoi
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
            </Link>
          </Panel>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <RequireAuth>
      <ProfileContent />
    </RequireAuth>
  );
}
