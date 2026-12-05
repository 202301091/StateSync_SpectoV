import { create } from "zustand";
import {
  cacheSnapshots,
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
import { useAuthStore } from "@/store/authStore";

function getUserId() {
  return useAuthStore.getState().user?.id || null;
}

function getClientDeviceLabel() {
  if (typeof navigator === "undefined") return "web";
  const ua = navigator.userAgent || "";
  if (/Mobile|Android|iPhone|iPad/i.test(ua)) return "Mobile Browser";
  return "Desktop Browser";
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
      if (userId && restoredContext) {
        await saveWorkspaceContextLocally(userId, restoredContext);
        await restoreWorkspaceContext(userId, restoredContext);
      }

      set({
        isRestoring: false,
        pendingNewerConfirm: null,
        lastRestoredMessage: `Restored "${response.snapshot.label}" (v${response.snapshot.version}).`,
      });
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
  clearSnapshotMessage: () => set({ lastRestoredMessage: "", error: "" }),

  resetSnapshots: () =>
    set({
      snapshots: [],
      currentWorkspaceId: null,
      isLoading: false,
      isCreating: false,
      isRestoring: false,
      pendingNewerConfirm: null,
      error: "",
      lastRestoredMessage: "",
    }),
}));
