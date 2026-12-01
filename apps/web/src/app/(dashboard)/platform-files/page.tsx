"use client";

import { LoadingState } from "@/components/states";
import { TeacherRouteGuard } from "@/components/teacher-route-guard";
import { useMe } from "@/features/auth/hooks/use-auth";
import { TeacherPlatformFiles } from "@/features/teacher/components/teacher-platform-files";
import { SubAdminPlatformFiles } from "@/features/resources/components/sub-admin-platform-files";

export default function PlatformFilesPage() {
  const me = useMe();
  if (me.isPending) return <LoadingState label="Checking your permissions…" />;
  const isSubAdmin = me.data?.roles.some((role) => role.role === "SUB_ADMIN") ?? false;
  return isSubAdmin ? <SubAdminPlatformFiles /> : <TeacherRouteGuard><TeacherPlatformFiles /></TeacherRouteGuard>;
}