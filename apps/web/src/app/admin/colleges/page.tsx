"use client";

import { RequireRole } from "@/components/require-role";
import { CollegeAdmin } from "@/features/academic/components/college-admin";

export default function AdminCollegesPage() {
  return (
    <RequireRole roles={["PLATFORM_ADMIN"]}>
      <CollegeAdmin />
    </RequireRole>
  );
}
