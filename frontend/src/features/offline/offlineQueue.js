import { getLocalDb } from "@/lib/localDb";
import { useSyncStatusStore } from "@/store/syncStatusStore";

export function isNavigatorOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/**
 * Return true when offline or when Axios failed due to network/server reachability
 * (as opposed to an HTTP 4xx/5xx server validation or auth error).
 */
export function isNetworkFailure(error) {
  if (isNavigatorOffline()) return true;
  if (!error) return false;
  return !error.response && error.code !== "ERR_CANCELED";
}

export function generateClientId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `local_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function buildPendingOperation({
  userId,
  workspaceId,
  entityType,
  entityId,
  action,
  payload = {},
  baseVersion = null,
}) {
  return {
    opId: generateClientId(),
    userId,
    workspaceId,
    entityType,
    entityId,
    action,
    payload,
    baseVersion,
    status: "pending",
    attempts: 0,
    lastError: null,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Enqueue a local operation into IndexedDB pendingOperations and refresh counts.
 * For "context" upserts, replaces older pending context ops for the same workspace
 * so rapid offline context edits stay compact.
 */
export async function enqueuePendingOperation(input) {
  const db = getLocalDb();
  if (!db || !input?.userId) return null;

  const op = buildPendingOperation(input);

  await db.transaction("rw", db.pendingOperations, async () => {
    if (input.entityType === "context" && input.workspaceId) {
      const existing = await db.pendingOperations
        .where("workspaceId")
        .equals(input.workspaceId)
        .toArray();
      const staleContextSeqs = existing
        .filter(
          (row) =>
            row.userId === input.userId &&
            row.entityType === "context" &&
            row.status === "pending"
        )
        .map((row) => row.seq);
      if (staleContextSeqs.length > 0) {
        await db.pendingOperations.bulkDelete(staleContextSeqs);
      }
    }
    await db.pendingOperations.add(op);
  });

  await useSyncStatusStore.getState().refreshPendingCounts(input.userId);
  return op;
}

export async function listPendingOperationsForUser(userId) {
  const db = getLocalDb();
  if (!db || !userId) return [];
  const rows = await db.pendingOperations
    .where("userId")
    .equals(userId)
    .toArray();
  return rows.sort((a, b) => (a.seq || 0) - (b.seq || 0));
}
