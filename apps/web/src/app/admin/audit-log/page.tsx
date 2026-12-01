"use client";

import { RequireRole } from "@/components/require-role";
import { PlatformAuditLog } from "@/features/users/components/platform-audit-log";

export default function AdminAuditLogPage() {
  return <RequireRole roles={["PLATFORM_ADMIN"]}><PlatformAuditLog /></RequireRole>;
}