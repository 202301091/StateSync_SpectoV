import { create } from "zustand";

export const WORKSPACE_TABS = ["overview", "tasks", "notes"];

export const useWorkspaceUiStore = create((set) => ({
  activeTab: "overview",
  isSidebarCollapsed: false,
  isMobileSidebarOpen: false,

  setActiveTab: (tab) => {
    if (!WORKSPACE_TABS.includes(tab)) return;
    set({ activeTab: tab });
  },

  toggleSidebar: () =>
    set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),

  setSidebarCollapsed: (collapsed) =>
    set({ isSidebarCollapsed: Boolean(collapsed) }),

  setMobileSidebarOpen: (open) =>
    set({ isMobileSidebarOpen: Boolean(open) }),

  resetWorkspaceUi: () =>
    set({
      activeTab: "overview",
      isSidebarCollapsed: false,
      isMobileSidebarOpen: false,
    }),
}));
