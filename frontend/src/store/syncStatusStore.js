import { create } from "zustand";
import { getLocalDb } from "@/lib/localDb";

function deriveSyncStatus({
  isOnline,
  pendingCount,
  failedCount,
  conflictCount,
  isSyncing,
}) {
  if (isSyncing) return "syncing";
  if (conflictCount > 0) return "conflict";
  if (!isOnline && pendingCount > 0) return "saved_locally";
  if (!isOnline) return "offline";
  if (failedCount > 0) return "failed";
  if (pendingCount > 0) return "pending_sync";
  return "synced";
}

function getInitialOnline() {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

export const useSyncStatusStore = create((set, get) => ({
  isOnline: getInitialOnline(),
  isSyncing: false,
  pendingCount: 0,
  failedCount: 0,
  conflictCount: 0,
  syncStatus: getInitialOnline() ? "synced" : "offline",
  lastSyncedAt: null,
  lastSyncError: "",

  setOnline: (online) => {
    const isOnline = Boolean(online);
    const state = get();
    set({
      isOnline,
      syncStatus: deriveSyncStatus({
        isOnline,
        pendingCount: state.pendingCount,
        failedCount: state.failedCount,
        conflictCount: state.conflictCount,
        isSyncing: state.isSyncing,
      }),
    });
  },

  setSyncing: (isSyncing) => {
    const state = get();
    set({
      isSyncing: Boolean(isSyncing),
      syncStatus: deriveSyncStatus({
        isOnline: state.isOnline,
        pendingCount: state.pendingCount,
        failedCount: state.failedCount,
        conflictCount: state.conflictCount,
        isSyncing: Boolean(isSyncing),
      }),
    });
  },

  setSyncOutcome: ({ lastSyncedAt = null, lastSyncError = "" }) => {
    set((state) => ({
      lastSyncedAt: lastSyncedAt || state.lastSyncedAt,
      lastSyncError,
    }));
  },

  refreshPendingCounts: async (userId) => {
    const db = getLocalDb();
    if (!db || !userId) {
      set((state) => ({
        pendingCount: 0,
        failedCount: 0,
        conflictCount: 0,
        syncStatus: deriveSyncStatus({
          isOnline: state.isOnline,
          pendingCount: 0,
          failedCount: 0,
          conflictCount: 0,
          isSyncing: state.isSyncing,
        }),
      }));
      return { pendingCount: 0, failedCount: 0, conflictCount: 0 };
    }

    try {
      const [ops, conflicts] = await Promise.all([
        db.pendingOperations.where("userId").equals(userId).toArray(),
        db.conflicts.where("userId").equals(userId).toArray(),
      ]);
      const pendingCount = ops.filter(
        (op) => op.status === "pending" || op.status === "failed"
      ).length;
      const failedCount = ops.filter((op) => op.status === "failed").length;
      const conflictCount = conflicts.filter(
        (c) => c.status === "unresolved"
      ).length;

      set((state) => ({
        pendingCount,
        failedCount,
        conflictCount,
        syncStatus: deriveSyncStatus({
          isOnline: state.isOnline,
          pendingCount,
          failedCount,
          conflictCount,
          isSyncing: state.isSyncing,
        }),
      }));

      return { pendingCount, failedCount, conflictCount };
    } catch {
      return {
        pendingCount: get().pendingCount,
        failedCount: get().failedCount,
        conflictCount: get().conflictCount,
      };
    }
  },

  resetSyncStatus: () =>
    set({
      isSyncing: false,
      pendingCount: 0,
      failedCount: 0,
      conflictCount: 0,
      syncStatus: getInitialOnline() ? "synced" : "offline",
      lastSyncedAt: null,
      lastSyncError: "",
    }),
}));
