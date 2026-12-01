import { RequireRole } from "@/components/require-role";
import { TeacherVerificationQueue } from "@/features/users/components/teacher-verification-queue";

export default function TeachersPage() {
  return <RequireRole roles={["SUB_ADMIN"]}><TeacherVerificationQueue /></RequireRole>;
}