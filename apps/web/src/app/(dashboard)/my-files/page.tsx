import { TeacherRouteGuard } from "@/components/teacher-route-guard";
import { TeacherMyFiles } from "@/features/teacher/components/teacher-my-files";

export default function MyFilesPage() {
  return (
    <TeacherRouteGuard>
      <TeacherMyFiles />
    </TeacherRouteGuard>
  );
}