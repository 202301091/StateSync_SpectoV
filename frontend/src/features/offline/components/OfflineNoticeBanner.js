"use client";

import { WifiOff } from "lucide-react";
import { useSyncStatusStore } from "@/store/syncStatusStore";

/**
 * Informs the user when offline and clearly communicates which operations work locally.
 */
export function OfflineNoticeBanner() {
  const isOnline = useSyncStatusStore((state) => state.isOnline);
  const pendingCount = useSyncStatusStore((state) => state.pendingCount);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="flex flex-col gap-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:text-amber-200"
    >
      <div className="flex items-start gap-2 sm:items-center">
        <WifiOff className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" />
        <span>
          <strong>You are offline.</strong> Cached workspaces, tasks, notes,
          drafts, filters, and the Builder workflow still work and save locally
          in IndexedDB.{" "}
          <span className="opacity-85">
            (Creating/deleting workspaces and authentication require internet.)
          </span>
        </span>
      </div>
      {pendingCount > 0 ? (
        <span className="shrink-0 font-semibold">
          {pendingCount} {pendingCount === 1 ? "change" : "changes"} queued
        </span>
      ) : null}
    </div>
  );
}
