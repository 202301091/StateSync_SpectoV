import { create } from "zustand";
import { getApiErrorMessage } from "@/lib/api";
import {
  cacheWorkspaces,
  deleteCachedWorkspace,
  getCachedWorkspaceById,
  getCachedWorkspaces,
  upsertCachedWorkspace,
} from "@/features/localPersistence/localRepository";
import {
  isNavigatorOffline,
  isNetworkFailure,
} from "@/features/offline/offlineQueue";
import {
  createWorkspaceRequest,
  deleteWorkspaceRequest,
  getWorkspaceRequest,
  listWorkspacesRequest,
  openWorkspaceRequest,
  updateWorkspaceRequest,
} from "@/features/workspaces/workspace.api";
import { useAuthStore } from "@/store/authStore";

function getUserId() {
  return useAuthStore.getState().user?.id || null;
}

export const useWorkspaceStore = create((set) => ({
  workspaces: [],
  activeWorkspace: null,
  isLoading: false,
  error: "",

  fetchWorkspaces: async () => {
    const userId = getUserId();
    set({ isLoading: true, error: "" });

    const cached = userId ? await getCachedWorkspaces(userId) : [];
    if (cached.length > 0) {
      set({ workspaces: cached });
    }

    try {
      const response = await listWorkspacesRequest();
      set({ workspaces: response.workspaces, isLoading: false });
      if (userId) {
        await cacheWorkspaces(userId, response.workspaces);
      }
      return response.workspaces;
    } catch (error) {
      // Keep locally cached workspaces visible if offline/network unreachable.
      if (!error?.response && cached.length > 0) {
        set({ isLoading: false, error: "" });
        return cached;
      }
      set({
        isLoading: false,
        error: getApiErrorMessage(error, "Failed to load workspaces."),
      });
      return null;
    }
  },

  fetchWorkspaceById: async (workspaceId) => {
    const userId = getUserId();
    set({ isLoading: true, error: "" });

    const cached = userId
      ? await getCachedWorkspaceById(userId, workspaceId)
      : null;
    if (cached) {
      set({ activeWorkspace: cached });
    }

    try {
      const response = await getWorkspaceRequest(workspaceId);
      set({ activeWorkspace: response.workspace, isLoading: false });
      await upsertCachedWorkspace(response.workspace);
      return response.workspace;
    } catch (error) {
      if (!error?.response && cached) {
        set({ activeWorkspace: cached, isLoading: false, error: "" });
        return cached;
      }
      set({
        activeWorkspace: null,
        isLoading: false,
        error: getApiErrorMessage(error, "Could not load workspace."),
      });
      return null;
    }
  },

  createWorkspace: async (payload) => {
    const response = await createWorkspaceRequest(payload);
    set((state) => ({
      workspaces: [response.workspace, ...state.workspaces],
    }));
    await upsertCachedWorkspace(response.workspace);
    return response.workspace;
  },

  updateWorkspace: async (workspaceId, payload) => {
    const response = await updateWorkspaceRequest(workspaceId, payload);
    set((state) => ({
      workspaces: state.workspaces.map((ws) =>
        ws.id === workspaceId ? response.workspace : ws
      ),
      activeWorkspace:
        state.activeWorkspace?.id === workspaceId
          ? response.workspace
          : state.activeWorkspace,
    }));
    await upsertCachedWorkspace(response.workspace);
    return response.workspace;
  },

  deleteWorkspace: async (workspaceId) => {
    const userId = getUserId();
    await deleteWorkspaceRequest(workspaceId);
    set((state) => ({
      workspaces: state.workspaces.filter((ws) => ws.id !== workspaceId),
      activeWorkspace:
        state.activeWorkspace?.id === workspaceId ? null : state.activeWorkspace,
    }));
    if (userId) {
      await deleteCachedWorkspace(userId, workspaceId);
    }
  },

  openWorkspace: async (workspaceId) => {
    const userId = getUserId();
    if (isNavigatorOffline()) {
      const cached = userId
        ? await getCachedWorkspaceById(userId, workspaceId)
        : null;
      if (cached) {
        const openedLocal = {
          ...cached,
          lastOpenedAt: new Date().toISOString(),
        };
        set((state) => ({
          activeWorkspace: openedLocal,
          workspaces: state.workspaces.map((ws) =>
            ws.id === workspaceId ? openedLocal : ws
          ),
        }));
        await upsertCachedWorkspace(openedLocal);
        return openedLocal;
      }
    }

    try {
      const response = await openWorkspaceRequest(workspaceId);
      set((state) => ({
        activeWorkspace: response.workspace,
        workspaces: state.workspaces.map((ws) =>
          ws.id === workspaceId ? response.workspace : ws
        ),
      }));
      await upsertCachedWorkspace(response.workspace);
      return response.workspace;
    } catch (error) {
      if (isNetworkFailure(error) && userId) {
        const cached = await getCachedWorkspaceById(userId, workspaceId);
        if (cached) {
          set({ activeWorkspace: cached });
          return cached;
        }
      }
      throw error;
    }
  },

  resetWorkspaces: () =>
    set({
      workspaces: [],
      activeWorkspace: null,
      isLoading: false,
      error: "",
    }),
}));
