"use client";

import { RequireRole } from "@/components/require-role";
import { DepartmentAdmin } from "@/features/academic/components/department-admin";

export default function AdminDepartmentsPage() {
  return (
    <RequireRole roles={["PLATFORM_ADMIN"]}>
      <DepartmentAdmin />
    </RequireRole>
  );
}
