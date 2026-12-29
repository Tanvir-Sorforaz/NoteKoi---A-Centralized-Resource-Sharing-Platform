"use client";

import { RequireRole } from "@/components/require-role";
import { SessionAdminPanel } from "@/features/academic/components/session-admin-panel";
import { PageHeader } from "@/components/page-header";

export default function AdminSessionsPage() {
  return (
    <RequireRole roles={["PLATFORM_ADMIN"]}>
      <div className="flex flex-col gap-4">
        <PageHeader title="Sessions" description="Sessions belong to a department. Select one to manage its batches." />
        <SessionAdminPanel />
      </div>
    </RequireRole>
  );
}
