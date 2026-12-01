import { RequireRole } from "@/components/require-role";
import { SubAdminReports } from "@/features/governance/components/sub-admin-reports";

export default function ReportsPage() {
  return <RequireRole roles={["SUB_ADMIN"]}><SubAdminReports /></RequireRole>;
}