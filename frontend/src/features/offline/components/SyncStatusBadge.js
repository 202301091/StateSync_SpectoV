"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudOff,
  GitCompare,
  HardDrive,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { runSyncEngine } from "@/features/sync/syncEngine";
import { useAuthStore } from "@/store/authStore";
import { useConflictStore } from "@/store/conflictStore";
import { useSyncStatusStore } from "@/store/syncStatusStore";

/**
 * Displays real-time connection, queued operation count, conflict alerts, and sync controls.
 * Never claims "Synced" when offline, conflicted, or when pending local operations exist.
 */
export function SyncStatusBadge({ cloudVersion = null }) {
  const userId = useAuthStore((state) => state.user?.id);
  const isOnline = useSyncStatusStore((state) => state.isOnline);
  const isSyncing = useSyncStatusStore((state) => state.isSyncing);
  const syncStatus = useSyncStatusStore((state) => state.syncStatus);
  const pendingCount = useSyncStatusStore((state) => state.pendingCount);
  const conflictCount = useSyncStatusStore((state) => state.conflictCount);
  const lastSyncError = useSyncStatusStore((state) => state.lastSyncError);
  const openConflictModal = useConflictStore(
    (state) => state.openConflictModal
  );

  function handleManualSync() {
    if (!userId || isSyncing || !isOnline) return;
    runSyncEngine(userId, { includeFailed: true });
  }

  if (syncStatus === "syncing") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" />
        Syncing...
      </span>
    );
  }

  if (syncStatus === "conflict" || conflictCount > 0) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
          <GitCompare className="h-3 w-3" />
          Conflict ({conflictCount})
        </span>
        <button
          type="button"
          onClick={() => openConflictModal()}
          className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-background px-2 py-0.5 text-[11px] font-medium text-rose-700 transition-colors hover:bg-rose-500/10 dark:text-rose-300"
        >
          Review
        </button>
      </div>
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
      <div className="inline-flex items-center gap-1.5">
        <span
          title={lastSyncError || "Some queued changes failed to sync."}
          className="inline-flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-0.5 text-[11px] font-medium text-destructive"
        >
          <AlertTriangle className="h-3 w-3" />
          Sync failed ({pendingCount} pending)
        </span>
        {userId ? (
          <button
            type="button"
            onClick={handleManualSync}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        ) : null}
      </div>
    );
  }

  if (pendingCount > 0) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
          <Clock className="h-3 w-3" />
          Online · Waiting to sync ({pendingCount})
        </span>
        {userId ? (
          <button
            type="button"
            onClick={handleManualSync}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
          >
            <RefreshCw className="h-3 w-3" />
            Sync now
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
      <CheckCircle2 className="h-3 w-3" />
      Synced{cloudVersion ? ` (v${cloudVersion})` : ""}
    </span>
  );
}
