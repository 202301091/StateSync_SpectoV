import { create } from "zustand";

export const WORKSPACE_TABS = ["overview", "tasks", "notes", "builder", "snapshots"];

const TAB_DEFAULT_COMPONENT = {
  overview: "overview-panel",
  tasks: "kanban-board",
  notes: "notes-panel",
  builder: "workflow-builder",
  snapshots: "snapshot-history",
};

export const useWorkspaceUiStore = create((set) => ({
  workspaceId: null,
  currentRoute: "/dashboard",
  activeTab: "overview",
  selectedComponentId: "overview-panel",
  isSidebarCollapsed: false,
  isMobileSidebarOpen: false,
  activePanel: null,
  scrollPosition: 0,

  setWorkspaceNavigation: ({ workspaceId, currentRoute, activeTab }) =>
    set((state) => {
      const nextTab =
        activeTab && WORKSPACE_TABS.includes(activeTab)
          ? activeTab
          : state.activeTab;
      return {
        workspaceId: workspaceId ?? state.workspaceId,
        currentRoute: currentRoute ?? state.currentRoute,
        activeTab: nextTab,
        selectedComponentId:
          state.activePanel === null
            ? TAB_DEFAULT_COMPONENT[nextTab] || null
            : state.selectedComponentId,
      };
    }),

  setActiveTab: (tab) => {
    if (!WORKSPACE_TABS.includes(tab)) return;
    set({
      activeTab: tab,
      activePanel: null,
      selectedComponentId: TAB_DEFAULT_COMPONENT[tab] || null,
    });
  },

  setUiPanel: ({ activePanel = null, selectedComponentId = null }) =>
    set((state) => ({
      activePanel,
      selectedComponentId:
        selectedComponentId ||
        TAB_DEFAULT_COMPONENT[state.activeTab] ||
        null,
    })),

  setScrollPosition: (scrollPosition) =>
    set({ scrollPosition: Math.max(0, Math.round(Number(scrollPosition) || 0)) }),

  toggleSidebar: () =>
    set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),

  setSidebarCollapsed: (collapsed) =>
    set({ isSidebarCollapsed: Boolean(collapsed) }),

  setMobileSidebarOpen: (open) =>
    set({ isMobileSidebarOpen: Boolean(open) }),

  hydrateWorkspaceUi: (snapshot) =>
    set((state) => ({
      workspaceId: snapshot.workspaceId ?? state.workspaceId,
      currentRoute: snapshot.currentRoute ?? state.currentRoute,
      activeTab: WORKSPACE_TABS.includes(snapshot.activeTab)
        ? snapshot.activeTab
        : "overview",
      selectedComponentId: snapshot.selectedComponentId ?? null,
      isSidebarCollapsed:
        typeof snapshot.sidebarOpen === "boolean"
          ? !snapshot.sidebarOpen
          : false,
      activePanel: snapshot.activePanel ?? null,
      scrollPosition: Number(snapshot.scrollPosition) || 0,
    })),

  resetWorkspaceUi: () =>
    set({
      workspaceId: null,
      currentRoute: "/dashboard",
      activeTab: "overview",
      selectedComponentId: "overview-panel",
      isSidebarCollapsed: false,
      isMobileSidebarOpen: false,
      activePanel: null,
      scrollPosition: 0,
    }),
}));
