import Dexie from "dexie";

let dbInstance = null;

/**
 * Return the singleton StateSync Dexie database in browser environments,
 * or null safely during Next.js SSR prerendering.
 */
export function getLocalDb() {
  if (typeof window === "undefined") {
    return null;
  }

  if (!dbInstance) {
    const db = new Dexie("statesync_local_db");

    // Version 1 schema: every record is scoped by userId so multiple accounts
    // on the same browser never leak data across sessions.
    db.version(1).stores({
      workspaces: "id, userId, updatedAt, lastOpenedAt",
      tasks: "id, workspaceId, userId, status, updatedAt",
      notes: "id, workspaceId, userId, updatedAt",
      drafts: "key, userId, workspaceId, entityType, entityId, updatedAt",
      workspaceContexts: "key, userId, workspaceId, updatedAt",
      snapshots: "id, userId, workspaceId, version, createdAt",
      pendingOperations:
        "++seq, opId, userId, workspaceId, entityType, status, createdAt",
      syncMeta: "key, userId, workspaceId, updatedAt",
    });

    // Version 2 schema: adds persistent unresolved conflict storage.
    db.version(2).stores({
      workspaces: "id, userId, updatedAt, lastOpenedAt",
      tasks: "id, workspaceId, userId, status, updatedAt",
      notes: "id, workspaceId, userId, updatedAt",
      drafts: "key, userId, workspaceId, entityType, entityId, updatedAt",
      workspaceContexts: "key, userId, workspaceId, updatedAt",
      snapshots: "id, userId, workspaceId, version, createdAt",
      pendingOperations:
        "++seq, opId, userId, workspaceId, entityType, status, createdAt",
      syncMeta: "key, userId, workspaceId, updatedAt",
      conflicts:
        "id, opId, userId, workspaceId, entityType, entityId, status, createdAt",
    });

    dbInstance = db;
  }

  return dbInstance;
}

/**
 * Helper to create a deterministic compound key for drafts and contexts.
 */
export function makeContextKey(userId, workspaceId) {
  return `${userId}:${workspaceId}`;
}

export function makeDraftKey(userId, workspaceId, entityType, entityId) {
  return `${userId}:${workspaceId}:${entityType}:${entityId}`;
}
