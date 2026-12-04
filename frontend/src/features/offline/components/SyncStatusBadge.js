"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudOff,
  HardDrive,
  Loader2,
} from "lucide-react";
import { useSyncStatusStore } from "@/store/syncStatusStore";

/**
 * Displays real-time connection and local/pending synchronization state.
 * Never claims "Synced" when offline or when pending local operations exist.
 */
export function SyncStatusBadge({ cloudVersion = null }) {
  const isOnline = useSyncStatusStore((state) => state.isOnline);
  const syncStatus = useSyncStatusStore((state) => state.syncStatus);
  const pendingCount = useSyncStatusStore((state) => state.pendingCount);

  if (syncStatus === "syncing") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" />
        Syncing...
      </span>
    );
  }

  if (!isOnline && pendingCount > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
        <HardDrive className="h-3 w-3" />
        Offline · Saved locally ({pendingCount} pending)
      </span>
    );
  }

  if (!isOnline) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
        <CloudOff className="h-3 w-3" />
        Offline · Local cache
      </span>
    );
  }

  if (syncStatus === "failed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-0.5 text-[11px] font-medium text-destructive">
        <AlertTriangle className="h-3 w-3" />
        Sync failed ({pendingCount} pending)
      </span>
    );
  }

  if (pendingCount > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
        <Clock className="h-3 w-3" />
        Online · Waiting to sync ({pendingCount})
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
      <CheckCircle2 className="h-3 w-3" />
      Synced{cloudVersion ? ` (v${cloudVersion})` : ""}
    </span>
  );
}
