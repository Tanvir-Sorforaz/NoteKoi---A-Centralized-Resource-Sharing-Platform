"use client";

import { RequireRole } from "@/components/require-role";
import { CatalogAdmin } from "@/features/academic/components/catalog-admin";

export default function AdminCoursesPage() {
  return (
    <RequireRole roles={["PLATFORM_ADMIN"]}>
      <CatalogAdmin />
    </RequireRole>
  );
}
