import { create } from "zustand";
import {
  deleteLocalDraft,
  saveWorkspaceContextLocally,
  upsertCachedNote,
  upsertCachedTask,
} from "@/features/localPersistence/localRepository";
import { saveWorkspaceCloudContextRequest } from "@/features/cloud/cloudContext.api";
import { updateNoteRequest } from "@/features/notes/note.api";
import { restoreWorkspaceContext } from "@/features/recovery/recoveryService";
import { updateTaskRequest } from "@/features/tasks/task.api";
import { getApiErrorMessage } from "@/lib/api";
import { getLocalDb } from "@/lib/localDb";
import { useAuthStore } from "@/store/authStore";
import { useNoteStore } from "@/store/noteStore";
import { useSyncStatusStore } from "@/store/syncStatusStore";
import { useTaskStore } from "@/store/taskStore";

export function makeConflictId(userId, entityType, entityId) {
  return `${userId}:${entityType}:${entityId}`;
}

async function applyResolvedEntityToLocalAndStores({
  userId,
  workspaceId,
  entityType,
  entityId,
  entity,
  applyContextToUi = false,
}) {
  if (!entity) return;

  if (entityType === "task") {
    await upsertCachedTask(entity);
    if (userId) {
      await deleteLocalDraft(userId, workspaceId, "task", entityId);
    }
    if (useAuthStore.getState().user?.id !== userId) return;
    useTaskStore.setState((state) => {
      if (state.currentWorkspaceId !== workspaceId) return {};
      const exists = state.tasks.some((t) => t.id === entity.id);
      return {
        tasks: exists
          ? state.tasks.map((t) => (t.id === entity.id ? entity : t))
          : [entity, ...state.tasks],
        error: "",
      };
    });
    return;
  }

  if (entityType === "note") {
    await upsertCachedNote(entity);
    if (userId) {
      await deleteLocalDraft(userId, workspaceId, "note", entityId);
    }
    if (useAuthStore.getState().user?.id !== userId) return;
    useNoteStore.setState((state) => {
      if (state.currentWorkspaceId !== workspaceId) return {};
      const nextDrafts = { ...state.draftsByNoteId };
      delete nextDrafts[entityId];
      const exists = state.notes.some((n) => n.id === entity.id);
      return {
        notes: exists
          ? state.notes.map((n) => (n.id === entity.id ? entity : n))
          : [entity, ...state.notes],
        draftsByNoteId: nextDrafts,
        saveStatusByNoteId: {
          ...state.saveStatusByNoteId,
          [entityId]: "saved",
        },
        saveErrorByNoteId: {
          ...state.saveErrorByNoteId,
          [entityId]: "",
        },
        lastSavedAtByNoteId: {
          ...state.lastSavedAtByNoteId,
          [entityId]: entity.updatedAt,
        },
      };
    });
    return;
  }

  if (entityType === "context" && entity.contextData) {
    const contextSnapshot = {
      ...entity.contextData,
      workspaceId,
      updatedAt: entity.updatedAt,
      cloudVersion: entity.version,
    };
    await saveWorkspaceContextLocally(userId, contextSnapshot);
    if (
      applyContextToUi &&
      typeof window !== "undefined" &&
      window.location.pathname.includes(`/workspaces/${workspaceId}`)
    ) {
      await restoreWorkspaceContext(userId, contextSnapshot);
    }
  }
}

export const useConflictStore = create((set, get) => ({
  conflicts: [],
  isModalOpen: false,
  selectedConflictId: null,
  isResolving: false,
  resolveError: "",

  loadConflicts: async (userId) => {
    const db = getLocalDb();
    if (!db || !userId) {
      set({ conflicts: [], selectedConflictId: null });
      return [];
    }

    try {
      const rows = await db.conflicts
        .where("userId")
        .equals(userId)
        .toArray();
      const unresolved = rows
        .filter((row) => row.status === "unresolved")
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      set((state) => ({
        conflicts: unresolved,
        selectedConflictId: unresolved.some(
          (c) => c.id === state.selectedConflictId
        )
          ? state.selectedConflictId
          : unresolved[0]?.id || null,
      }));
      return unresolved;
    } catch {
      return [];
    }
  },

  recordConflicts: async (userId, records = []) => {
    const db = getLocalDb();
    if (!db || !userId || records.length === 0) return;

    const normalized = records.map((rec) => ({
      ...rec,
      id: rec.id || makeConflictId(userId, rec.entityType, rec.entityId),
      userId,
      status: "unresolved",
      createdAt: rec.createdAt || new Date().toISOString(),
    }));

    await db.conflicts.bulkPut(normalized);
    await get().loadConflicts(userId);
    await useSyncStatusStore.getState().refreshPendingCounts(userId);
  },

  openConflictModal: (conflictId = null) =>
    set((state) => ({
      isModalOpen: true,
      resolveError: "",
      selectedConflictId:
        conflictId || state.selectedConflictId || state.conflicts[0]?.id || null,
    })),

  closeConflictModal: () =>
    set({
      isModalOpen: false,
      resolveError: "",
    }),

  selectConflict: (conflictId) =>
    set({
      selectedConflictId: conflictId,
      resolveError: "",
    }),

  resolveConflict: async (conflictId, strategy, mergedPayload = null) => {
    const userId = useAuthStore.getState().user?.id;
    const conflict = get().conflicts.find((c) => c.id === conflictId);
    if (!userId || !conflict) return null;

    set({ isResolving: true, resolveError: "" });
    const db = getLocalDb();

    try {
      if (strategy === "use_cloud") {
        await applyResolvedEntityToLocalAndStores({
          userId,
          workspaceId: conflict.workspaceId,
          entityType: conflict.entityType,
          entityId: conflict.entityId,
          entity: conflict.serverData,
          applyContextToUi: true,
        });

        if (db) {
          await db.conflicts.delete(conflictId);
        }
        const remaining = await get().loadConflicts(userId);
        await useSyncStatusStore.getState().refreshPendingCounts(userId);
        set({
          isResolving: false,
          isModalOpen: remaining.length > 0 ? get().isModalOpen : false,
        });
        return conflict.serverData;
      }

      const payloadToApply =
        strategy === "merge" && mergedPayload
          ? mergedPayload
          : conflict.localPayload || {};

      let resolvedEntity = null;
      if (conflict.entityType === "task") {
        const res = await updateTaskRequest(
          conflict.workspaceId,
          conflict.entityId,
          {
            ...payloadToApply,
            baseVersion: conflict.serverVersion,
          }
        );
        resolvedEntity = res.task;
      } else if (conflict.entityType === "note") {
        const res = await updateNoteRequest(
          conflict.workspaceId,
          conflict.entityId,
          {
            ...payloadToApply,
            baseVersion: conflict.serverVersion,
          }
        );
        resolvedEntity = res.note;
      } else if (conflict.entityType === "context") {
        const res = await saveWorkspaceCloudContextRequest(
          conflict.workspaceId,
          payloadToApply.contextData || conflict.localData || {},
          payloadToApply.deviceLabel || "web",
          conflict.serverVersion
        );
        resolvedEntity = res.cloudContext;
      }

      await applyResolvedEntityToLocalAndStores({
        userId,
        workspaceId: conflict.workspaceId,
        entityType: conflict.entityType,
        entityId: conflict.entityId,
        entity: resolvedEntity,
      });

      if (db) {
        await db.conflicts.delete(conflictId);
      }
      const remaining = await get().loadConflicts(userId);
      await useSyncStatusStore.getState().refreshPendingCounts(userId);
      useSyncStatusStore.getState().setSyncOutcome({
        lastSyncedAt: new Date().toISOString(),
        lastSyncError: "",
      });

      set({
        isResolving: false,
        isModalOpen: remaining.length > 0 ? get().isModalOpen : false,
      });
      return resolvedEntity;
    } catch (error) {
      // If cloud advanced again before resolution completed, refresh serverData in-place.
      if (
        error?.response?.status === 409 &&
        error?.response?.data?.details?.code === "VERSION_CONFLICT"
      ) {
        const details = error.response.data.details;
        const updatedRecord = {
          ...conflict,
          serverVersion: details.serverVersion,
          serverData: details.serverData,
          message:
            error.response.data.message ||
            "Cloud version changed again while resolving. Review updated server copy.",
        };
        if (db) {
          await db.conflicts.put(updatedRecord);
          await get().loadConflicts(userId);
        }
        set({
          isResolving: false,
          resolveError: updatedRecord.message,
        });
        return null;
      }

      set({
        isResolving: false,
        resolveError: getApiErrorMessage(
          error,
          "Could not resolve conflict right now. Ensure you are online and try again."
        ),
      });
      return null;
    }
  },

  resetConflicts: () =>
    set({
      conflicts: [],
      isModalOpen: false,
      selectedConflictId: null,
      isResolving: false,
      resolveError: "",
    }),
}));
