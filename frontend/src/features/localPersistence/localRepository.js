import {
  getLocalDb,
  makeContextKey,
  makeDraftKey,
} from "@/lib/localDb";

function safeRun(fn, fallback = null) {
  const db = getLocalDb();
  if (!db) return Promise.resolve(fallback);
  return fn(db).catch((error) => {
    console.warn("[LocalPersistence]", error?.message || error);
    return fallback;
  });
}

export async function getCachedWorkspaces(userId) {
  if (!userId) return [];
  return safeRun(async (db) => {
    const rows = await db.workspaces.where("userId").equals(userId).toArray();
    return rows.sort(
      (a, b) =>
        new Date(b.lastOpenedAt || b.updatedAt) -
        new Date(a.lastOpenedAt || a.updatedAt)
    );
  }, []);
}

export async function getCachedWorkspaceById(userId, workspaceId) {
  if (!userId || !workspaceId) return null;
  return safeRun(async (db) => {
    const row = await db.workspaces.get(workspaceId);
    return row && row.userId === userId ? row : null;
  }, null);
}

export async function cacheWorkspaces(userId, workspaces = []) {
  if (!userId) return;
  await safeRun(async (db) => {
    const serverIds = new Set(workspaces.map((w) => w.id));
    await db.transaction("rw", db.workspaces, async () => {
      const existing = await db.workspaces
        .where("userId")
        .equals(userId)
        .toArray();
      const staleIds = existing
        .filter((w) => !serverIds.has(w.id))
        .map((w) => w.id);
      if (staleIds.length > 0) {
        await db.workspaces.bulkDelete(staleIds);
      }
      if (workspaces.length > 0) {
        await db.workspaces.bulkPut(workspaces);
      }
    });
  });
}

export async function upsertCachedWorkspace(workspace) {
  if (!workspace?.id) return;
  await safeRun((db) => db.workspaces.put(workspace));
}

export async function deleteCachedWorkspace(userId, workspaceId) {
  if (!userId || !workspaceId) return;
  await safeRun(async (db) => {
    await db.transaction(
      "rw",
      db.workspaces,
      db.tasks,
      db.notes,
      db.drafts,
      db.workspaceContexts,
      async () => {
        await db.workspaces.delete(workspaceId);
        await db.tasks.where("workspaceId").equals(workspaceId).delete();
        await db.notes.where("workspaceId").equals(workspaceId).delete();
        await db.drafts.where("workspaceId").equals(workspaceId).delete();
        await db.workspaceContexts.delete(makeContextKey(userId, workspaceId));
      }
    );
  });
}

export async function getCachedTasks(userId, workspaceId) {
  if (!userId || !workspaceId) return [];
  return safeRun(async (db) => {
    const rows = await db.tasks
      .where("workspaceId")
      .equals(workspaceId)
      .toArray();
    return rows
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }, []);
}

export async function cacheTasks(userId, workspaceId, tasks = []) {
  if (!userId || !workspaceId) return;
  await safeRun(async (db) => {
    const serverIds = new Set(tasks.map((t) => t.id));
    await db.transaction("rw", db.tasks, db.pendingOperations, async () => {
      const pendingRows = await db.pendingOperations
        .where("workspaceId")
        .equals(workspaceId)
        .toArray();
      const pendingEntityIds = new Set(
        pendingRows
          .filter((op) => op.userId === userId && op.entityType === "task")
          .map((op) => op.entityId)
      );

      const existing = await db.tasks
        .where("workspaceId")
        .equals(workspaceId)
        .toArray();
      const staleIds = existing
        .filter(
          (t) =>
            t.userId === userId &&
            !serverIds.has(t.id) &&
            !pendingEntityIds.has(t.id)
        )
        .map((t) => t.id);
      if (staleIds.length > 0) {
        await db.tasks.bulkDelete(staleIds);
      }

      const safeServerTasks = tasks.filter((t) => !pendingEntityIds.has(t.id));
      if (safeServerTasks.length > 0) {
        await db.tasks.bulkPut(safeServerTasks);
      }
    });
  });
}

export async function upsertCachedTask(task) {
  if (!task?.id) return;
  await safeRun((db) => db.tasks.put(task));
}

export async function deleteCachedTask(taskId) {
  if (!taskId) return;
  await safeRun((db) => db.tasks.delete(taskId));
}

export async function getCachedNotes(userId, workspaceId) {
  if (!userId || !workspaceId) return [];
  return safeRun(async (db) => {
    const rows = await db.notes
      .where("workspaceId")
      .equals(workspaceId)
      .toArray();
    return rows
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }, []);
}

export async function cacheNotes(userId, workspaceId, notes = []) {
  if (!userId || !workspaceId) return;
  await safeRun(async (db) => {
    const serverIds = new Set(notes.map((n) => n.id));
    await db.transaction("rw", db.notes, db.pendingOperations, async () => {
      const pendingRows = await db.pendingOperations
        .where("workspaceId")
        .equals(workspaceId)
        .toArray();
      const pendingEntityIds = new Set(
        pendingRows
          .filter((op) => op.userId === userId && op.entityType === "note")
          .map((op) => op.entityId)
      );

      const existing = await db.notes
        .where("workspaceId")
        .equals(workspaceId)
        .toArray();
      const staleIds = existing
        .filter(
          (n) =>
            n.userId === userId &&
            !serverIds.has(n.id) &&
            !pendingEntityIds.has(n.id)
        )
        .map((n) => n.id);
      if (staleIds.length > 0) {
        await db.notes.bulkDelete(staleIds);
      }

      const safeServerNotes = notes.filter((n) => !pendingEntityIds.has(n.id));
      if (safeServerNotes.length > 0) {
        await db.notes.bulkPut(safeServerNotes);
      }
    });
  });
}

export async function upsertCachedNote(note) {
  if (!note?.id) return;
  await safeRun((db) => db.notes.put(note));
}

export async function deleteCachedNote(noteId) {
  if (!noteId) return;
  await safeRun((db) => db.notes.delete(noteId));
}

export async function saveLocalDraft(
  userId,
  workspaceId,
  entityType,
  entityId,
  payload
) {
  if (!userId || !workspaceId || !entityType || !entityId) return;
  const key = makeDraftKey(userId, workspaceId, entityType, entityId);
  await safeRun((db) =>
    db.drafts.put({
      key,
      userId,
      workspaceId,
      entityType,
      entityId,
      ...payload,
      updatedAt: payload.updatedAt || new Date().toISOString(),
    })
  );
}

export async function getLocalDrafts(userId, entityType = null) {
  if (!userId) return [];
  return safeRun(async (db) => {
    const rows = await db.drafts.where("userId").equals(userId).toArray();
    return entityType
      ? rows.filter((d) => d.entityType === entityType)
      : rows;
  }, []);
}

export async function deleteLocalDraft(
  userId,
  workspaceId,
  entityType,
  entityId
) {
  if (!userId || !workspaceId || !entityType || !entityId) return;
  const key = makeDraftKey(userId, workspaceId, entityType, entityId);
  await safeRun((db) => db.drafts.delete(key));
}

export async function saveWorkspaceContextLocally(userId, context) {
  if (!userId || !context?.workspaceId) return;
  const key = makeContextKey(userId, context.workspaceId);
  await safeRun((db) =>
    db.workspaceContexts.put({
      key,
      userId,
      workspaceId: context.workspaceId,
      context,
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function getWorkspaceContextLocally(userId, workspaceId) {
  if (!userId || !workspaceId) return null;
  const key = makeContextKey(userId, workspaceId);
  return safeRun(async (db) => {
    const row = await db.workspaceContexts.get(key);
    return row?.context || null;
  }, null);
}

export async function getLatestWorkspaceContextForUser(userId) {
  if (!userId) return null;
  return safeRun(async (db) => {
    const rows = await db.workspaceContexts
      .where("userId")
      .equals(userId)
      .toArray();
    if (rows.length === 0) return null;
    rows.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    return rows[0];
  }, null);
}

export async function getCachedSnapshots(userId, workspaceId) {
  if (!userId || !workspaceId) return [];
  return safeRun(async (db) => {
    const rows = await db.snapshots
      .where("workspaceId")
      .equals(workspaceId)
      .toArray();
    return rows
      .filter((s) => s.userId === userId)
      .sort((a, b) => (b.version || 0) - (a.version || 0));
  }, []);
}

export async function cacheSnapshots(userId, workspaceId, snapshots = []) {
  if (!userId || !workspaceId) return;
  await safeRun(async (db) => {
    const serverIds = new Set(snapshots.map((s) => s.id));
    await db.transaction("rw", db.snapshots, async () => {
      const existing = await db.snapshots
        .where("workspaceId")
        .equals(workspaceId)
        .toArray();
      const staleIds = existing
        .filter((s) => s.userId === userId && !serverIds.has(s.id))
        .map((s) => s.id);
      if (staleIds.length > 0) {
        await db.snapshots.bulkDelete(staleIds);
      }
      if (snapshots.length > 0) {
        await db.snapshots.bulkPut(snapshots);
      }
    });
  });
}

export async function upsertCachedSnapshot(snapshot) {
  if (!snapshot?.id) return;
  await safeRun((db) => db.snapshots.put(snapshot));
}

export async function deleteCachedSnapshot(snapshotId) {
  if (!snapshotId) return;
  await safeRun((db) => db.snapshots.delete(snapshotId));
}

export async function getLocalPersistenceSummary(userId) {
  if (!userId) {
    return {
      workspaces: 0,
      tasks: 0,
      notes: 0,
      drafts: 0,
      contexts: 0,
      snapshots: 0,
    };
  }
  return safeRun(
    async (db) => {
      const [workspaces, tasks, notes, drafts, contexts, snapshots] =
        await Promise.all([
          db.workspaces.where("userId").equals(userId).count(),
          db.tasks.where("userId").equals(userId).count(),
          db.notes.where("userId").equals(userId).count(),
          db.drafts.where("userId").equals(userId).count(),
          db.workspaceContexts.where("userId").equals(userId).count(),
          db.snapshots.where("userId").equals(userId).count(),
        ]);
      return { workspaces, tasks, notes, drafts, contexts, snapshots };
    },
    {
      workspaces: 0,
      tasks: 0,
      notes: 0,
      drafts: 0,
      contexts: 0,
      snapshots: 0,
    }
  );
}

export async function clearUserLocalData(userId) {
  if (!userId) return;
  await safeRun(async (db) => {
    await db.transaction(
      "rw",
      db.workspaces,
      db.tasks,
      db.notes,
      db.drafts,
      db.workspaceContexts,
      db.snapshots,
      db.pendingOperations,
      db.conflicts,
      db.syncMeta,
      async () => {
        await db.workspaces.where("userId").equals(userId).delete();
        await db.tasks.where("userId").equals(userId).delete();
        await db.notes.where("userId").equals(userId).delete();
        await db.drafts.where("userId").equals(userId).delete();
        await db.workspaceContexts.where("userId").equals(userId).delete();
        await db.snapshots.where("userId").equals(userId).delete();
        await db.pendingOperations.where("userId").equals(userId).delete();
        await db.conflicts.where("userId").equals(userId).delete();
        await db.syncMeta.where("userId").equals(userId).delete();
      }
    );
  });
}

const SESSION_META_KEY = "last_authenticated_user";

export async function saveOfflineUserSession(user) {
  if (!user?.id) return;
  await safeRun((db) =>
    db.syncMeta.put({
      key: SESSION_META_KEY,
      userId: user.id,
      workspaceId: null,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      updatedAt: new Date().toISOString(),
    })
  );
}

export async function getOfflineUserSession() {
  return safeRun(async (db) => {
    const row = await db.syncMeta.get(SESSION_META_KEY);
    return row?.user || null;
  }, null);
}

export async function clearOfflineUserSession() {
  await safeRun((db) => db.syncMeta.delete(SESSION_META_KEY));
}
