"use client";

import { RequireRole } from "@/components/require-role";
import { PlatformSubAdmins } from "@/features/users/components/platform-sub-admins";

export default function AdminSubAdminsPage() {
  return (
    <RequireRole roles={["PLATFORM_ADMIN"]}>
      <PlatformSubAdmins />
    </RequireRole>
  );
}
