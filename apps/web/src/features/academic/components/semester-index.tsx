"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { StatePanel } from "@/components/state-panel";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { useSemesters } from "../semester-hooks";

export function SemesterIndex() {
  const router = useRouter();
  const semesters = useSemesters();

  useEffect(() => {
    const first = semesters.data?.[0];
    if (first) router.replace(`/semesters/${first.id}`);
  }, [router, semesters.data]);

  if (semesters.isPending || semesters.data?.length) return <LoadingState label="Loading semesters…" />;
  if (semesters.isError) {
    return (
      <StatePanel
        variant="error"
        title="Could not load semesters"
        description={semesters.error instanceof Error ? semesters.error.message : "Check your connection and try again."}
        action={
          <Button type="button" variant="outline" onClick={() => void semesters.refetch()}>
            Retry
          </Button>
        }
      />
    );
  }
  return (
    <StatePanel
      variant="library"
      title="No semesters available"
      description="Academic semesters will appear here once configured for your institution."
    />
  );
}
