"use client";

import { GitCompare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConflictStore } from "@/store/conflictStore";

/**
 * Alerts the user whenever one or more sync conflicts need resolution.
 */
export function ConflictNoticeBanner() {
  const conflicts = useConflictStore((state) => state.conflicts);
  const openConflictModal = useConflictStore(
    (state) => state.openConflictModal
  );

  if (conflicts.length === 0) return null;

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-950 sm:flex-row sm:items-center sm:justify-between dark:text-rose-100"
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <GitCompare className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 sm:mt-0 dark:text-rose-400" />
        <span>
          <strong>
            {conflicts.length}{" "}
            {conflicts.length === 1 ? "sync conflict" : "sync conflicts"} detected.
          </strong>{" "}
          Cloud changes arrived from another tab or device while your local copy
          also changed. No data was overwritten.
        </span>
      </div>

      <Button
        type="button"
        size="sm"
        variant="destructive"
        onClick={() => openConflictModal(conflicts[0]?.id)}
        className="shrink-0"
      >
        Resolve {conflicts.length === 1 ? "Conflict" : "Conflicts"}
      </Button>
    </div>
  );
}
