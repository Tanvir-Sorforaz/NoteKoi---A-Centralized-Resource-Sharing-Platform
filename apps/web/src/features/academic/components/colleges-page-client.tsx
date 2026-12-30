"use client";

import { useMe } from "@/features/auth/hooks/use-auth";
import { OtherCollegesBrowser } from "./other-colleges-browser";
import { PublicCollegesExplorer } from "./public-colleges-explorer";

/**
 * `/colleges` route entry:
 * - Signed-in users keep the hierarchical `OtherCollegesBrowser` (backed by `/resources/browse/*`).
 * - Guests get `PublicCollegesExplorer` (College → Departments → Courses via public APIs only).
 */
export function CollegesPageClient() {
  const me = useMe();

  if (me.data) {
    return <OtherCollegesBrowser />;
  }

  return <PublicCollegesExplorer />;
}
