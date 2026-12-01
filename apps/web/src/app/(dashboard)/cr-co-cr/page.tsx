import { RequireRole } from "@/components/require-role";
import { SubAdminRepresentatives } from "@/features/users/components/sub-admin-representatives";

export default function CrCoCrPage() {
  return <RequireRole roles={["SUB_ADMIN"]}><SubAdminRepresentatives /></RequireRole>;
}