"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoadingState } from "@/components/states";
import { useMe } from "@/features/auth/hooks/use-auth";

export function TeacherRouteGuard({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const router = useRouter();

  useEffect(() => {
    if (!me.isPending && me.data?.type !== "TEACHER") router.replace("/dashboard");
  }, [me.data?.type, me.isPending, router]);

  if (me.isPending || me.data?.type !== "TEACHER") return <LoadingState label="Checking your permissions…" />;
  return <>{children}</>;
}