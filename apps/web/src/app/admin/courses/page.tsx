"use client";

import { RequireRole } from "@/components/require-role";
import { AdminNav } from "@/features/academic/components/admin-nav";
import { CatalogAdmin } from "@/features/academic/components/catalog-admin";

export default function AdminCoursesPage() {
  return (
    <RequireRole roles={["PLATFORM_ADMIN"]}>
      <div className="flex flex-col gap-6">
        <AdminNav />
        <CatalogAdmin />
      </div>
    </RequireRole>
  );
}
