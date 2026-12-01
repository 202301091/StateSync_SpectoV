import { create } from "zustand";
import { getApiErrorMessage } from "@/lib/api";
import {
  createWorkspaceRequest,
  deleteWorkspaceRequest,
  getWorkspaceRequest,
  listWorkspacesRequest,
  openWorkspaceRequest,
  updateWorkspaceRequest,
} from "@/features/workspaces/workspace.api";

export const useWorkspaceStore = create((set) => ({
  workspaces: [],
  activeWorkspace: null,
  isLoading: false,
  error: "",

  fetchWorkspaces: async () => {
    set({ isLoading: true, error: "" });
    try {
      const response = await listWorkspacesRequest();
      set({ workspaces: response.workspaces, isLoading: false });
      return response.workspaces;
    } catch (error) {
      set({
        isLoading: false,
        error: getApiErrorMessage(error, "Failed to load workspaces."),
      });
      return null;
    }
  },

  fetchWorkspaceById: async (workspaceId) => {
    set({ isLoading: true, error: "" });
    try {
      const response = await getWorkspaceRequest(workspaceId);
      set({ activeWorkspace: response.workspace, isLoading: false });
      return response.workspace;
    } catch (error) {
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
    return response.workspace;
  },

  deleteWorkspace: async (workspaceId) => {
    await deleteWorkspaceRequest(workspaceId);
    set((state) => ({
      workspaces: state.workspaces.filter((ws) => ws.id !== workspaceId),
      activeWorkspace:
        state.activeWorkspace?.id === workspaceId ? null : state.activeWorkspace,
    }));
  },

  openWorkspace: async (workspaceId) => {
    const response = await openWorkspaceRequest(workspaceId);
    set((state) => ({
      activeWorkspace: response.workspace,
      workspaces: state.workspaces.map((ws) =>
        ws.id === workspaceId ? response.workspace : ws
      ),
    }));
    return response.workspace;
  },

  resetWorkspaces: () =>
    set({
      workspaces: [],
      activeWorkspace: null,
      isLoading: false,
      error: "",
    }),
}));
