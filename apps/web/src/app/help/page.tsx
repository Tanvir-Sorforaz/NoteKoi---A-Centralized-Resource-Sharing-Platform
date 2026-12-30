import { Bell, BookOpen, Globe, Lock, Search, Upload, Users } from "lucide-react";
import Link from "next/link";
import { SPINE_PALETTE } from "@/lib/spine-palette";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Help — NoteKoi" };

export default function HelpPage() {
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-5">
      <header className="bs-panel flex flex-col items-start gap-4 p-6 sm:p-8">
        <div>
          <h1 className="font-display text-[32px] font-extrabold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] sm:text-[44px]">
            Help
          </h1>
          <p className="mt-2 text-[17px] leading-[1.6] text-[var(--text-2)]">
            Resources follow your academic path: college, batch, and course.
          </p>
        </div>
        <Button asChild>
          <Link href="/search">
            <Search className="size-4" aria-hidden="true" />
            Open search
          </Link>
        </Button>
      </header>

      <div className="grid gap-3.5">
        <section className="bs-panel flex items-start gap-4 p-5">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-[14px]"
            style={{ backgroundColor: SPINE_PALETTE[0].tint, color: "var(--primary-c)" }}
          >
            <Search className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-[17px] font-bold leading-[1.3] text-[var(--ink)]">Find a resource</h2>
            <p className="mt-1 text-[15px] leading-[1.5] text-[var(--text-2)]">
              Search by title, description, or tag. Open any result to inspect its audience, version history, and downloadable file.
            </p>
          </div>
        </section>

        <section className="bs-panel flex items-start gap-4 p-5">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-[14px]"
            style={{ backgroundColor: SPINE_PALETTE[2].tint, color: "var(--success-c)" }}
          >
            <Upload className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-[17px] font-bold leading-[1.3] text-[var(--ink)]">Share a resource</h2>
            <p className="mt-1 text-[15px] leading-[1.5] text-[var(--text-2)]">
              Choose a course and upload a file. Student uploads go through batch moderation; teacher uploads start as Private until shared.
            </p>
            <Link href="/my-uploads" className="mt-2 inline-block text-[14px] font-semibold text-[var(--primary-c)] hover:underline">
              View my uploads
            </Link>
          </div>
        </section>

        <section className="bs-panel flex items-start gap-4 p-5">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-[14px]"
            style={{ backgroundColor: SPINE_PALETTE[3].tint, color: "var(--alert)" }}
          >
            <Bell className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-[17px] font-bold leading-[1.3] text-[var(--ink)]">Follow decisions</h2>
            <p className="mt-1 text-[15px] leading-[1.5] text-[var(--text-2)]">
              Notifications report when a resource is approved, needs changes, shared with your batch, or removed.
            </p>
            <Link href="/notifications" className="mt-2 inline-block text-[14px] font-semibold text-[var(--primary-c)] hover:underline">
              View notifications
            </Link>
          </div>
        </section>
      </div>

      <section className="bs-panel p-6">
        <h2 className="font-display text-[20px] font-bold leading-[1.2] text-[var(--ink)]">How visibility works</h2>
        <ul className="mt-4 grid gap-4 text-[15px] text-[var(--text-2)] sm:grid-cols-2">
          <li className="flex items-start gap-2.5">
            <Lock className="mt-0.5 size-4 shrink-0 text-[var(--text-3)]" aria-hidden="true" />
            <span><strong className="text-[var(--ink)]">Private:</strong> only the uploader can read it.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Users className="mt-0.5 size-4 shrink-0 text-[var(--text-2)]" aria-hidden="true" />
            <span><strong className="text-[var(--ink)]">My session:</strong> visible only to granted batches.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <BookOpen className="mt-0.5 size-4 shrink-0 text-[var(--text-2)]" aria-hidden="true" />
            <span><strong className="text-[var(--ink)]">College:</strong> visible to verified members of one college.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Globe className="mt-0.5 size-4 shrink-0 text-[var(--success-c)]" aria-hidden="true" />
            <span><strong className="text-[var(--ink)]">Platform:</strong> shared across colleges and visible to guests.</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
