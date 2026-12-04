import {
  deleteCachedNote,
  deleteCachedTask,
  saveWorkspaceContextLocally,
  upsertCachedNote,
  upsertCachedTask,
} from "@/features/localPersistence/localRepository";
import {
  isNavigatorOffline,
  isNetworkFailure,
  listPendingOperationsForUser,
} from "@/features/offline/offlineQueue";
import { syncOperationsRequest } from "@/features/sync/sync.api";
import { getLocalDb } from "@/lib/localDb";
import { useAuthStore } from "@/store/authStore";
import { makeConflictId, useConflictStore } from "@/store/conflictStore";
import { useNoteStore } from "@/store/noteStore";
import { useSyncStatusStore } from "@/store/syncStatusStore";
import { useTaskStore } from "@/store/taskStore";

const MAX_BATCH_SIZE = 50;
const BASE_RETRY_DELAY_MS = 2000;
const MAX_RETRY_DELAY_MS = 30000;
const MAX_BACKOFF_ATTEMPTS = 4;

let activeSyncPromise = null;
let rerunOptions = null;
let retryTimerId = null;
let retryAttempt = 0;

export function cancelScheduledSyncRetries() {
  if (retryTimerId) {
    clearTimeout(retryTimerId);
    retryTimerId = null;
  }
  retryAttempt = 0;
}

function scheduleExponentialBackoff(userId) {
  if (typeof window === "undefined" || !userId || isNavigatorOffline()) {
    return;
  }
  if (retryAttempt >= MAX_BACKOFF_ATTEMPTS || retryTimerId) {
    return;
  }

  const delay = Math.min(
    BASE_RETRY_DELAY_MS * 2 ** retryAttempt,
    MAX_RETRY_DELAY_MS
  );
  retryAttempt += 1;

  retryTimerId = setTimeout(() => {
    retryTimerId = null;
    const currentUserId = useAuthStore.getState().user?.id;
    if (currentUserId === userId && !isNavigatorOffline()) {
      runSyncEngine(userId);
    }
  }, delay);
}

async function reconcileAppliedResults(userId, batchOps, results) {
  const opById = new Map(batchOps.map((op) => [op.opId, op]));
  const taskUpserts = [];
  const taskDeletes = [];
  const noteUpserts = [];
  const noteDeletes = [];

  for (const result of results) {
    if (result.status !== "applied" || !result.entity) {
      continue;
    }
    const op = opById.get(result.opId);
    if (!op) continue;

    if (op.entityType === "task") {
      if (op.action === "delete") {
        await deleteCachedTask(op.entityId);
        taskDeletes.push({ workspaceId: op.workspaceId, id: op.entityId });
      } else {
        await upsertCachedTask(result.entity);
        taskUpserts.push(result.entity);
      }
    } else if (op.entityType === "note") {
      if (op.action === "delete") {
        await deleteCachedNote(op.entityId);
        noteDeletes.push({ workspaceId: op.workspaceId, id: op.entityId });
      } else {
        await upsertCachedNote(result.entity);
        noteUpserts.push(result.entity);
      }
    } else if (op.entityType === "context" && result.entity.contextData) {
      await saveWorkspaceContextLocally(userId, op.workspaceId, {
        ...result.entity.contextData,
        workspaceId: op.workspaceId,
        updatedAt: result.entity.updatedAt,
      });
    }
  }

  if (useAuthStore.getState().user?.id !== userId) {
    return;
  }

  if (taskUpserts.length > 0 || taskDeletes.length > 0) {
    useTaskStore.setState((state) => {
      if (!state.currentWorkspaceId) return {};
      let nextTasks = [...state.tasks];

      for (const del of taskDeletes) {
        if (del.workspaceId === state.currentWorkspaceId) {
          nextTasks = nextTasks.filter((t) => t.id !== del.id);
        }
      }
      for (const entity of taskUpserts) {
        if (entity.workspaceId !== state.currentWorkspaceId) continue;
        const idx = nextTasks.findIndex((t) => t.id === entity.id);
        if (idx >= 0) {
          nextTasks[idx] = entity;
        } else {
          nextTasks = [entity, ...nextTasks];
        }
      }

      return { tasks: nextTasks };
    });
  }

  if (noteUpserts.length > 0 || noteDeletes.length > 0) {
    useNoteStore.setState((state) => {
      if (!state.currentWorkspaceId) return {};
      let nextNotes = [...state.notes];
      const nextSaveStatuses = { ...state.saveStatusByNoteId };
      const nextLastSavedAt = { ...state.lastSavedAtByNoteId };

      for (const del of noteDeletes) {
        if (del.workspaceId === state.currentWorkspaceId) {
          nextNotes = nextNotes.filter((n) => n.id !== del.id);
        }
      }
      for (const entity of noteUpserts) {
        if (entity.workspaceId !== state.currentWorkspaceId) continue;
        const idx = nextNotes.findIndex((n) => n.id === entity.id);
        if (idx >= 0) {
          nextNotes[idx] = entity;
        } else {
          nextNotes = [entity, ...nextNotes];
        }
        nextSaveStatuses[entity.id] = "saved";
        nextLastSavedAt[entity.id] = entity.updatedAt;
      }

      return {
        notes: nextNotes,
        saveStatusByNoteId: nextSaveStatuses,
        lastSavedAtByNoteId: nextLastSavedAt,
      };
    });
  }
}

async function buildLocalConflictData(db, queuedOp) {
  if (queuedOp.entityType === "task") {
    const cached = await db.tasks.get(queuedOp.entityId);
    return {
      ...(cached || {}),
      ...(queuedOp.payload || {}),
      id: queuedOp.entityId,
      workspaceId: queuedOp.workspaceId,
      version: queuedOp.baseVersion ?? cached?.version ?? 1,
    };
  }
  if (queuedOp.entityType === "note") {
    const cached = await db.notes.get(queuedOp.entityId);
    return {
      ...(cached || {}),
      ...(queuedOp.payload || {}),
      id: queuedOp.entityId,
      workspaceId: queuedOp.workspaceId,
      version: queuedOp.baseVersion ?? cached?.version ?? 1,
    };
  }
  return {
    workspaceId: queuedOp.workspaceId,
    version: queuedOp.baseVersion ?? 1,
    contextData: queuedOp.payload?.contextData || {},
  };
}

async function executeSyncPass(userId, { includeFailed = false } = {}) {
  const db = getLocalDb();
  if (!db || !userId) {
    return { status: "idle", syncedCount: 0, failedCount: 0, conflictCount: 0 };
  }

  if (isNavigatorOffline()) {
    useSyncStatusStore.getState().setOnline(false);
    await useSyncStatusStore.getState().refreshPendingCounts(userId);
    return { status: "offline", syncedCount: 0, failedCount: 0, conflictCount: 0 };
  }

  const allOps = await listPendingOperationsForUser(userId);
  const queue = allOps.filter((op) =>
    includeFailed
      ? op.status === "pending" || op.status === "failed"
      : op.status === "pending"
  );

  if (queue.length === 0) {
    await useSyncStatusStore.getState().refreshPendingCounts(userId);
    return { status: "empty", syncedCount: 0, failedCount: 0, conflictCount: 0 };
  }

  const syncStore = useSyncStatusStore.getState();
  syncStore.setSyncing(true);

  let syncedCount = 0;
  let failedCount = 0;
  let conflictCount = 0;
  let firstErrorMessage = "";

  try {
    for (let offset = 0; offset < queue.length; offset += MAX_BATCH_SIZE) {
      if (useAuthStore.getState().user?.id !== userId) {
        break;
      }

      const chunk = queue.slice(offset, offset + MAX_BATCH_SIZE);
      const wireOperations = chunk.map((op) => ({
        opId: op.opId,
        workspaceId: op.workspaceId,
        entityType: op.entityType,
        entityId: op.entityId ?? null,
        action: op.action,
        payload: op.payload || {},
        baseVersion: op.baseVersion ?? null,
        clientTimestamp: op.createdAt,
      }));

      const response = await syncOperationsRequest(wireOperations);
      const results = Array.isArray(response?.results) ? response.results : [];
      const opByOpId = new Map(chunk.map((op) => [op.opId, op]));
      const confirmedSeqs = [];
      const detectedConflicts = [];

      await reconcileAppliedResults(userId, chunk, results);

      for (const result of results) {
        const queuedOp = opByOpId.get(result.opId);
        if (!queuedOp) continue;

        if (
          result.status === "applied" ||
          result.status === "duplicate_skipped"
        ) {
          confirmedSeqs.push(queuedOp.seq);
          syncedCount += 1;
        } else if (result.status === "conflict") {
          conflictCount += 1;
          confirmedSeqs.push(queuedOp.seq);
          const localData = await buildLocalConflictData(db, queuedOp);
          const targetEntityId =
            queuedOp.entityId ||
            result.entityId ||
            queuedOp.workspaceId;
          detectedConflicts.push({
            id: makeConflictId(userId, queuedOp.entityType, targetEntityId),
            opId: queuedOp.opId,
            userId,
            workspaceId: queuedOp.workspaceId,
            entityType: queuedOp.entityType,
            entityId: targetEntityId,
            action: queuedOp.action,
            localVersion: result.localVersion ?? queuedOp.baseVersion ?? 1,
            serverVersion: result.serverVersion,
            localData,
            localPayload: queuedOp.payload || {},
            serverData: result.serverData,
            message:
              result.message ||
              "Conflict detected: cloud copy was modified on another device.",
            createdAt: new Date().toISOString(),
          });
        } else {
          failedCount += 1;
          const errMsg =
            result.message || "Operation could not be synced to server.";
          if (!firstErrorMessage) {
            firstErrorMessage = errMsg;
          }
          await db.pendingOperations.update(queuedOp.seq, {
            status: "failed",
            attempts: (queuedOp.attempts || 0) + 1,
            lastError: errMsg,
          });
        }
      }

      if (detectedConflicts.length > 0) {
        await useConflictStore
          .getState()
          .recordConflicts(userId, detectedConflicts);
      }

      if (confirmedSeqs.length > 0) {
        await db.pendingOperations.bulkDelete(confirmedSeqs);
      }
    }

    cancelScheduledSyncRetries();

    useSyncStatusStore.getState().setSyncOutcome({
      lastSyncedAt: syncedCount > 0 ? new Date().toISOString() : null,
      lastSyncError: failedCount > 0 ? firstErrorMessage : "",
    });
    useSyncStatusStore.getState().setOnline(true);

    return {
      status:
        conflictCount > 0
          ? "conflict"
          : failedCount > 0
          ? "partial_failure"
          : "synced",
      syncedCount,
      failedCount,
      conflictCount,
      error: firstErrorMessage,
    };
  } catch (error) {
    const offlineOrNetwork = isNetworkFailure(error);
    const errorMessage =
      error?.response?.data?.message ||
      error?.message ||
      "Synchronization failed.";

    if (offlineOrNetwork) {
      useSyncStatusStore.getState().setSyncOutcome({
        lastSyncError: "Waiting for connection to sync pending changes.",
      });
      scheduleExponentialBackoff(userId);
    } else {
      useSyncStatusStore.getState().setSyncOutcome({
        lastSyncError: errorMessage,
      });
    }

    return {
      status: offlineOrNetwork ? "network_error" : "error",
      syncedCount,
      failedCount,
      error: errorMessage,
    };
  } finally {
    useSyncStatusStore.getState().setSyncing(false);
    await useSyncStatusStore.getState().refreshPendingCounts(userId);
  }
}

/**
 * Flush queued IndexedDB operations to PostgreSQL in FIFO order with a single-flight lock.
 */
export async function runSyncEngine(userId, options = {}) {
  if (!userId) {
    return { status: "unauthenticated", syncedCount: 0, failedCount: 0 };
  }

  if (activeSyncPromise) {
    rerunOptions = {
      includeFailed:
        Boolean(rerunOptions?.includeFailed) || Boolean(options?.includeFailed),
    };
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    try {
      let lastOutcome = await executeSyncPass(userId, options);
      while (rerunOptions) {
        const nextOptions = rerunOptions;
        rerunOptions = null;
        if (useAuthStore.getState().user?.id !== userId) break;
        lastOutcome = await executeSyncPass(userId, nextOptions);
      }
      return lastOutcome;
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}
