import { TeacherRouteGuard } from "@/components/teacher-route-guard";
import { TeacherPlatformFiles } from "@/features/teacher/components/teacher-platform-files";

export default function PlatformFilesPage() {
  return <TeacherRouteGuard><TeacherPlatformFiles /></TeacherRouteGuard>;
}