import { create } from "zustand";
import {
  cacheNotes,
  cacheSnapshots,
  cacheTasks,
  deleteCachedSnapshot,
  getCachedSnapshots,
  saveWorkspaceContextLocally,
  upsertCachedSnapshot,
} from "@/features/localPersistence/localRepository";
import {
  isNavigatorOffline,
  isNetworkFailure,
} from "@/features/offline/offlineQueue";
import { restoreWorkspaceContext } from "@/features/recovery/recoveryService";
import {
  createSnapshotRequest,
  deleteSnapshotRequest,
  listSnapshotsRequest,
  restoreSnapshotRequest,
} from "@/features/snapshots/snapshot.api";
import { buildWorkspaceContext } from "@/features/workspaces/workspaceContext";
import { getApiErrorMessage } from "@/lib/api";
import { getLocalDb } from "@/lib/localDb";
import { useAuthStore } from "@/store/authStore";
import { useConflictStore } from "@/store/conflictStore";
import { useNoteStore } from "@/store/noteStore";
import { useSyncStatusStore } from "@/store/syncStatusStore";
import { useTaskStore } from "@/store/taskStore";

function getUserId() {
  return useAuthStore.getState().user?.id || null;
}

function getClientDeviceLabel() {
  if (typeof navigator === "undefined") return "web";
  const ua = navigator.userAgent || "";
  if (/Mobile|Android|iPhone|iPad/i.test(ua)) return "Mobile Browser";
  return "Desktop Browser";
}

let restoreToastTimerId = null;

function clearRestoreToastTimer() {
  if (restoreToastTimerId) {
    clearTimeout(restoreToastTimerId);
    restoreToastTimerId = null;
  }
}

async function clearWorkspacePendingAndConflicts(userId, workspaceId) {
  const db = getLocalDb();
  if (!db || !userId || !workspaceId) return;

  await db.transaction(
    "rw",
    db.pendingOperations,
    db.conflicts,
    db.drafts,
    async () => {
      const ops = await db.pendingOperations
        .where("workspaceId")
        .equals(workspaceId)
        .toArray();
      const opSeqs = ops
        .filter((op) => op.userId === userId)
        .map((op) => op.seq);
      if (opSeqs.length > 0) {
        await db.pendingOperations.bulkDelete(opSeqs);
      }

      const conflicts = await db.conflicts
        .where("workspaceId")
        .equals(workspaceId)
        .toArray();
      const conflictIds = conflicts
        .filter((c) => c.userId === userId)
        .map((c) => c.id);
      if (conflictIds.length > 0) {
        await db.conflicts.bulkDelete(conflictIds);
      }

      const drafts = await db.drafts
        .where("workspaceId")
        .equals(workspaceId)
        .toArray();
      const draftKeys = drafts
        .filter((d) => d.userId === userId)
        .map((d) => d.key);
      if (draftKeys.length > 0) {
        await db.drafts.bulkDelete(draftKeys);
      }
    }
  );

  await useConflictStore.getState().loadConflicts(userId);
  await useSyncStatusStore.getState().refreshPendingCounts(userId);
}

export const useSnapshotStore = create((set, get) => ({
  snapshots: [],
  currentWorkspaceId: null,
  isLoading: false,
  isCreating: false,
  isRestoring: false,
  pendingNewerConfirm: null,
  error: "",
  lastRestoredMessage: "",

  fetchSnapshots: async (workspaceId) => {
    const userId = getUserId();
    const switching = get().currentWorkspaceId !== workspaceId;
    set({
      isLoading: true,
      error: "",
      currentWorkspaceId: workspaceId,
      ...(switching ? { snapshots: [], pendingNewerConfirm: null } : {}),
    });

    const cached = userId ? await getCachedSnapshots(userId, workspaceId) : [];
    if (cached.length > 0) {
      set({ snapshots: cached });
    }

    if (isNavigatorOffline()) {
      set({ isLoading: false });
      return cached;
    }

    try {
      const response = await listSnapshotsRequest(workspaceId);
      set({ snapshots: response.snapshots, isLoading: false });
      if (userId) {
        await cacheSnapshots(userId, workspaceId, response.snapshots);
      }
      return response.snapshots;
    } catch (error) {
      if (isNetworkFailure(error)) {
        set({ isLoading: false, error: "" });
        return cached;
      }
      set({
        isLoading: false,
        error: getApiErrorMessage(error, "Could not load snapshots."),
      });
      return cached;
    }
  },

  createSnapshot: async (workspaceId, { label } = {}) => {
    set({ isCreating: true, error: "", lastRestoredMessage: "" });

    if (isNavigatorOffline()) {
      set({
        isCreating: false,
        error:
          "Creating cloud checkpoints requires an internet connection so other devices can restore them.",
      });
      return null;
    }

    try {
      const snapshotContext = buildWorkspaceContext(workspaceId);
      const response = await createSnapshotRequest(workspaceId, {
        label: label?.trim() || undefined,
        deviceLabel: getClientDeviceLabel(),
        snapshotData: snapshotContext,
      });

      set((state) => ({
        snapshots: [response.snapshot, ...state.snapshots],
        isCreating: false,
      }));
      await upsertCachedSnapshot(response.snapshot);
      return response.snapshot;
    } catch (error) {
      set({
        isCreating: false,
        error: getApiErrorMessage(error, "Failed to create checkpoint snapshot."),
      });
      return null;
    }
  },

  restoreSnapshot: async (
    workspaceId,
    snapshotId,
    { confirmOverwriteNewer = false } = {}
  ) => {
    const userId = getUserId();
    set({ isRestoring: true, error: "", lastRestoredMessage: "" });

    try {
      const response = await restoreSnapshotRequest(workspaceId, snapshotId, {
        confirmOverwriteNewer,
        deviceLabel: getClientDeviceLabel(),
      });

      const restoredContext = response.cloudContext?.contextData;
      if (userId) {
        await clearWorkspacePendingAndConflicts(userId, workspaceId);

        if (Array.isArray(response.tasks)) {
          await cacheTasks(userId, workspaceId, response.tasks);
          useTaskStore.setState({
            currentWorkspaceId: workspaceId,
            tasks: response.tasks,
            unsavedTaskDraft: null,
            isEditingTask: false,
            error: "",
          });
        }

        if (Array.isArray(response.notes)) {
          await cacheNotes(userId, workspaceId, response.notes);
          const nextStatuses = {};
          for (const note of response.notes) {
            nextStatuses[note.id] = "saved";
          }
          useNoteStore.setState({
            currentWorkspaceId: workspaceId,
            notes: response.notes,
            draftsByNoteId: {},
            saveStatusByNoteId: nextStatuses,
            saveErrorByNoteId: {},
            error: "",
          });
        }

        if (restoredContext) {
          await saveWorkspaceContextLocally(userId, restoredContext);
          await restoreWorkspaceContext(userId, restoredContext);
        }
      }

      clearRestoreToastTimer();
      set({
        isRestoring: false,
        pendingNewerConfirm: null,
        lastRestoredMessage: `Restored "${response.snapshot.label}" (v${response.snapshot.version}), including tasks, notes, and workflow state.`,
      });
      restoreToastTimerId = setTimeout(() => {
        restoreToastTimerId = null;
        set({ lastRestoredMessage: "" });
      }, 3000);
      return response;
    } catch (error) {
      if (
        error?.response?.status === 409 &&
        error?.response?.data?.details?.code === "NEWER_CLOUD_STATE"
      ) {
        set({
          isRestoring: false,
          pendingNewerConfirm: {
            snapshotId,
            message: error.response.data.message,
            details: error.response.data.details,
          },
        });
        return { requiresConfirmation: true };
      }

      set({
        isRestoring: false,
        error: getApiErrorMessage(error, "Could not restore snapshot."),
      });
      return null;
    }
  },

  deleteSnapshot: async (workspaceId, snapshotId) => {
    set({ error: "" });
    try {
      await deleteSnapshotRequest(workspaceId, snapshotId);
      set((state) => ({
        snapshots: state.snapshots.filter((s) => s.id !== snapshotId),
        pendingNewerConfirm:
          state.pendingNewerConfirm?.snapshotId === snapshotId
            ? null
            : state.pendingNewerConfirm,
      }));
      await deleteCachedSnapshot(snapshotId);
      return true;
    } catch (error) {
      set({
        error: getApiErrorMessage(error, "Could not delete snapshot."),
      });
      return false;
    }
  },

  clearPendingNewerConfirm: () => set({ pendingNewerConfirm: null }),
  clearSnapshotMessage: () => {
    clearRestoreToastTimer();
    set({ lastRestoredMessage: "", error: "" });
  },

  resetSnapshots: () => {
    clearRestoreToastTimer();
    set({
      snapshots: [],
      currentWorkspaceId: null,
      isLoading: false,
      isCreating: false,
      isRestoring: false,
      pendingNewerConfirm: null,
      error: "",
      lastRestoredMessage: "",
    });
  },
}));
