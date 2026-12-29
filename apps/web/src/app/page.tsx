import { BookOpen, CalendarClock, Globe, GraduationCap, Lock, Search, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { BookShelf } from "@/components/book-shelf";
import { SPINE_PALETTE } from "@/lib/spine-palette";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-5">
      {/* Hero panel with Book Shelf */}
      <section className="bs-panel flex flex-col justify-between gap-8 p-6 sm:p-10 lg:flex-row lg:items-end">
        <div className="flex max-w-[580px] flex-col gap-4">
          <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[44px]">
            Course notes, shared by the people who take the course.
          </h1>
          <p className="text-[17px] leading-[1.6] text-[var(--text-2)]">
            Students share notes reviewed by their class representatives. Teachers organize private drafts and publish
            material to specific batches or the entire platform.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button asChild size="lg">
              <Link href="/register">Create an account</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/search">
                <Search className="size-4" aria-hidden="true" />
                Browse public resources
              </Link>
            </Button>
          </div>
          <p className="text-[14px] text-[var(--text-3)]">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[var(--primary-c)] hover:underline">
              Sign in
            </Link>
          </p>
        </div>

        <div className="self-start lg:self-end">
          <BookShelf />
        </div>
      </section>

      {/* Two capability cards */}
      <section className="grid gap-4 md:grid-cols-2" aria-label="Platform capabilities">
        <div className="bs-panel flex flex-col gap-3 p-6">
          <div className="flex items-center justify-between gap-3">
            <span
              className="grid size-11 shrink-0 place-items-center rounded-[14px]"
              style={{ backgroundColor: SPINE_PALETTE[2].tint, color: "var(--success-c)" }}
            >
              <BookOpen className="size-5" aria-hidden="true" />
            </span>
            <Badge variant="success" dot>
              Available now
            </Badge>
          </div>
          <h2 className="font-display text-[24px] font-bold leading-[1.2] text-[var(--ink)]">
            Centralized academic resources
          </h2>
          <p className="text-[15px] leading-[1.5] text-[var(--text-2)]">
            Organized by college, department, session, semester, and course with version history, batch permissions,
            and traceable moderation.
          </p>
        </div>

        <div className="rounded-[20px] border border-dashed border-[var(--dashed)] bg-transparent p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-[var(--panel-alt)] text-[var(--text-3)]">
              <CalendarClock className="size-5" aria-hidden="true" />
            </span>
            <Badge variant="planned" dot>
              Planned
            </Badge>
          </div>
          <h2 className="font-display text-[24px] font-bold leading-[1.2] text-[var(--ink)]">
            Shared examination ecosystem
          </h2>
          <p className="text-[15px] leading-[1.5] text-[var(--text-2)]">
            Cross-college examinations, eligibility rules, submissions, and results are planned on the roadmap and
            not yet implemented in this release.
          </p>
        </div>
      </section>

      {/* Built for campus roles */}
      <section className="flex flex-col gap-3" aria-label="Built for campus roles">
        <h2 className="font-display text-[24px] font-bold leading-[1.2] text-[var(--ink)]">
          Built for campus roles
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="bs-panel flex flex-col gap-3 p-6">
            <span
              className="grid size-11 place-items-center rounded-[14px]"
              style={{ backgroundColor: SPINE_PALETTE[0].tint, color: "var(--primary-c)" }}
            >
              <GraduationCap className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-[17px] font-bold leading-[1.3] text-[var(--ink)]">Students</h3>
            <p className="text-[15px] leading-[1.5] text-[var(--text-2)]">
              Discover course material within your college and submit uploads for review.
            </p>
          </div>

          <div className="bs-panel flex flex-col gap-3 p-6">
            <span
              className="grid size-11 place-items-center rounded-[14px]"
              style={{ backgroundColor: SPINE_PALETTE[3].tint, color: "var(--alert)" }}
            >
              <Users className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-[17px] font-bold leading-[1.3] text-[var(--ink)]">CR &amp; Co-CR</h3>
            <p className="text-[15px] leading-[1.5] text-[var(--text-2)]">
              Review batch uploads, verify classmates, and escalate issues when needed.
            </p>
          </div>

          <div className="bs-panel flex flex-col gap-3 p-6">
            <span
              className="grid size-11 place-items-center rounded-[14px]"
              style={{ backgroundColor: SPINE_PALETTE[1].tint, color: "var(--warning-c)" }}
            >
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <h3 className="font-display text-[17px] font-bold leading-[1.3] text-[var(--ink)]">Teachers &amp; admins</h3>
            <p className="text-[15px] leading-[1.5] text-[var(--text-2)]">
              Keep drafts private, grant batch access, or share approved material across colleges.
            </p>
          </div>
        </div>
      </section>

      {/* Visibility levels */}
      <section aria-label="Resource visibility levels" className="bs-panel p-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 size-4 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold text-[var(--ink)]">Private</p>
              <p className="text-[13px] text-[var(--text-3)]">Visible only to the owner.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Users className="mt-0.5 size-4 shrink-0 text-[var(--text-2)]" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold text-[var(--ink)]">My session</p>
              <p className="text-[13px] text-[var(--text-3)]">Shared with selected batches.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <BookOpen className="mt-0.5 size-4 shrink-0 text-[var(--text-2)]" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold text-[var(--ink)]">College</p>
              <p className="text-[13px] text-[var(--text-3)]">Verified members of one college.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Globe className="mt-0.5 size-4 shrink-0 text-[var(--success-c)]" aria-hidden="true" />
            <div>
              <p className="text-[15px] font-semibold text-[var(--ink)]">Platform</p>
              <p className="text-[13px] text-[var(--text-3)]">Accessible across colleges and guests.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
