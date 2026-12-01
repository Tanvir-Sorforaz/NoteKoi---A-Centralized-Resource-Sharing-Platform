import { TeacherRouteGuard } from "@/components/teacher-route-guard";
import { TeacherPublished } from "@/features/teacher/components/teacher-published";

export default function PublishedPage() {
  return <TeacherRouteGuard><TeacherPublished /></TeacherRouteGuard>;
}