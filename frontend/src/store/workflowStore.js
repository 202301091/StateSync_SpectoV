import { create } from "zustand";
import {
  COMPONENT_TYPES,
  createDefaultWorkflowState,
} from "@/features/workflow/workflowHelpers";

function getOrCreate(state, workspaceId) {
  return state.workflowsByWorkspace[workspaceId] || createDefaultWorkflowState();
}

export const useWorkflowStore = create((set) => ({
  workflowsByWorkspace: {},

  updateWorkflowField: (workspaceId, patch) => {
    if (!workspaceId) return;
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: { ...current, ...patch },
        },
      };
    });
  },

  setWorkflowStep: (workspaceId, step) => {
    if (!workspaceId) return;
    const clamped = Math.min(5, Math.max(1, Number(step) || 1));
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: { ...current, currentStep: clamped },
        },
      };
    });
  },

  completeAndAdvanceStep: (workspaceId, step) => {
    if (!workspaceId) return;
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      const completed = Array.from(
        new Set([...current.completedSteps, step])
      ).sort((a, b) => a - b);
      const nextStep = Math.min(5, step + 1);
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: {
            ...current,
            completedSteps: completed,
            currentStep: nextStep,
          },
        },
      };
    });
  },

  addComponent: (workspaceId, type) => {
    if (!workspaceId) return;
    const preset =
      COMPONENT_TYPES.find((item) => item.value === type) || COMPONENT_TYPES[0];
    const id = `comp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newComponent = {
      id,
      type: preset.value,
      title: preset.defaultTitle,
      xAxis: "Period",
      yAxis: "Value",
    };
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: {
            ...current,
            components: [...current.components, newComponent],
            selectedComponentId: id,
          },
        },
      };
    });
  },

  selectComponent: (workspaceId, componentId) => {
    if (!workspaceId) return;
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: { ...current, selectedComponentId: componentId },
        },
      };
    });
  },

  updateSelectedComponent: (workspaceId, patch) => {
    if (!workspaceId) return;
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      if (!current.selectedComponentId) return state;
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: {
            ...current,
            components: current.components.map((comp) =>
              comp.id === current.selectedComponentId
                ? { ...comp, ...patch }
                : comp
            ),
          },
        },
      };
    });
  },

  addInputRow: (workspaceId) => {
    if (!workspaceId) return;
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      const nextIndex = current.temporaryInputs.length + 1;
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: {
            ...current,
            temporaryInputs: [
              ...current.temporaryInputs,
              { id: `row-${Date.now()}`, label: `Week ${nextIndex}`, value: "0" },
            ],
          },
        },
      };
    });
  },

  updateInputRow: (workspaceId, rowId, patch) => {
    if (!workspaceId) return;
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: {
            ...current,
            temporaryInputs: current.temporaryInputs.map((row) =>
              row.id === rowId ? { ...row, ...patch } : row
            ),
          },
        },
      };
    });
  },

  removeInputRow: (workspaceId, rowId) => {
    if (!workspaceId) return;
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: {
            ...current,
            temporaryInputs: current.temporaryInputs.filter(
              (row) => row.id !== rowId
            ),
          },
        },
      };
    });
  },

  markWorkflowSaved: (workspaceId) => {
    if (!workspaceId) return;
    set((state) => {
      const current = getOrCreate(state, workspaceId);
      const completed = Array.from(
        new Set([...current.completedSteps, 1, 2, 3, 4, 5])
      ).sort((a, b) => a - b);
      return {
        workflowsByWorkspace: {
          ...state.workflowsByWorkspace,
          [workspaceId]: {
            ...current,
            completedSteps: completed,
            currentStep: 5,
            lastSavedAt: new Date().toISOString(),
          },
        },
      };
    });
  },

  hydrateWorkflow: (workspaceId, workflowSnapshot, temporaryStateSnapshot) => {
    if (!workspaceId || !workflowSnapshot) return;
    const base = createDefaultWorkflowState();
    set((state) => ({
      workflowsByWorkspace: {
        ...state.workflowsByWorkspace,
        [workspaceId]: {
          ...base,
          ...workflowSnapshot,
          temporaryInputs:
            temporaryStateSnapshot?.temporaryInputs || base.temporaryInputs,
        },
      },
    }));
  },

  resetWorkspaceWorkflow: (workspaceId) => {
    if (!workspaceId) return;
    set((state) => {
      const next = { ...state.workflowsByWorkspace };
      delete next[workspaceId];
      return { workflowsByWorkspace: next };
    });
  },

  resetAllWorkflows: () => set({ workflowsByWorkspace: {} }),
}));
