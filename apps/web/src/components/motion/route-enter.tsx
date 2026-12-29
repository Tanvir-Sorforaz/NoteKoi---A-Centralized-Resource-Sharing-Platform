"use client";

import { m } from "motion/react";
import { usePathname } from "next/navigation";
import { motionTokens } from "@/lib/motion";

/**
 * Route-enter wrapper for page content only (never sidebar or top bar).
 * Skips opacity-0 entrance on `/` so the landing hero LCP headline is visible at first paint.
 */
export function RouteEnter({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/") {
    return <>{children}</>;
  }

  return (
    <m.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: motionTokens.duration.base, ease: motionTokens.ease.out }}
    >
      {children}
    </m.div>
  );
}
