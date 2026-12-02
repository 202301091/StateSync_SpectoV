import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  DEFAULT_TASK_FILTERS,
  normalizeTaskFilters,
} from "@/features/tasks/task.filters";

const noopStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

const safeStorage = createJSONStorage(() =>
  typeof window !== "undefined" ? window.localStorage : noopStorage
);

export const useTaskFilterStore = create(
  persist(
    (set) => ({
      filtersByWorkspace: {},

      setWorkspaceFilter: (workspaceId, patch) => {
        if (!workspaceId) return;
        set((state) => {
          const current = normalizeTaskFilters(
            state.filtersByWorkspace[workspaceId] || DEFAULT_TASK_FILTERS
          );
          return {
            filtersByWorkspace: {
              ...state.filtersByWorkspace,
              [workspaceId]: normalizeTaskFilters({ ...current, ...patch }),
            },
          };
        });
      },

      resetWorkspaceFilters: (workspaceId) => {
        if (!workspaceId) return;
        set((state) => {
          const next = { ...state.filtersByWorkspace };
          delete next[workspaceId];
          return { filtersByWorkspace: next };
        });
      },

      clearAllTaskFilters: () => set({ filtersByWorkspace: {} }),
    }),
    {
      name: "statesync_task_filters",
      storage: safeStorage,
      partialize: (state) => ({
        filtersByWorkspace: state.filtersByWorkspace,
      }),
    }
  )
);
