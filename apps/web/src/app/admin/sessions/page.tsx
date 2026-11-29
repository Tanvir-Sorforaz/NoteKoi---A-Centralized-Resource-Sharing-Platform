"use client";

import { RequireRole } from "@/components/require-role";
import { DepartmentAdmin } from "@/features/academic/components/department-admin";

export default function AdminSessionsPage() {
  return (
    <RequireRole roles={["PLATFORM_ADMIN"]}>
      <DepartmentAdmin initialTab="sessions" />
    </RequireRole>
  );
}
