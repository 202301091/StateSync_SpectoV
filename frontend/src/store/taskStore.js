import { create } from "zustand";
import { getApiErrorMessage } from "@/lib/api";
import {
  createTaskRequest,
  deleteTaskRequest,
  listTasksRequest,
  updateTaskRequest,
} from "@/features/tasks/task.api";

export const useTaskStore = create((set, get) => ({
  tasks: [],
  currentWorkspaceId: null,
  selectedTaskId: null,
  isEditingTask: false,
  unsavedTaskDraft: null,
  pendingOperation: null,
  isLoading: false,
  movingTaskId: null,
  error: "",

  fetchTasks: async (workspaceId) => {
    const switchingWorkspace = get().currentWorkspaceId !== workspaceId;
    set({
      isLoading: true,
      error: "",
      currentWorkspaceId: workspaceId,
      ...(switchingWorkspace
        ? {
            tasks: [],
            selectedTaskId: null,
            isEditingTask: false,
            unsavedTaskDraft: null,
          }
        : {}),
    });

    try {
      const response = await listTasksRequest(workspaceId);
      set((state) => ({
        tasks: response.tasks,
        isLoading: false,
        selectedTaskId: response.tasks.some((t) => t.id === state.selectedTaskId)
          ? state.selectedTaskId
          : null,
      }));
      return response.tasks;
    } catch (error) {
      set({
        isLoading: false,
        error: getApiErrorMessage(error, "Failed to load tasks."),
      });
      return null;
    }
  },

  createTask: async (workspaceId, payload) => {
    set({ pendingOperation: { type: "create", taskId: null } });
    try {
      const response = await createTaskRequest(workspaceId, payload);
      set((state) => ({
        tasks: [response.task, ...state.tasks],
        unsavedTaskDraft: null,
        isEditingTask: false,
        pendingOperation: null,
      }));
      return response.task;
    } catch (error) {
      set({ pendingOperation: null });
      throw error;
    }
  },

  updateTask: async (workspaceId, taskId, payload) => {
    set({ pendingOperation: { type: "update", taskId } });
    try {
      const response = await updateTaskRequest(workspaceId, taskId, payload);
      set((state) => ({
        tasks: state.tasks.map((task) =>
          task.id === taskId ? response.task : task
        ),
        unsavedTaskDraft: null,
        isEditingTask: false,
        pendingOperation: null,
      }));
      return response.task;
    } catch (error) {
      set({ pendingOperation: null });
      throw error;
    }
  },

  moveTaskStatus: async (workspaceId, taskId, status) => {
    set({
      movingTaskId: taskId,
      error: "",
      pendingOperation: { type: "move", taskId, targetStatus: status },
    });
    try {
      const response = await updateTaskRequest(workspaceId, taskId, { status });
      set((state) => ({
        tasks: state.tasks.map((task) =>
          task.id === taskId ? response.task : task
        ),
        movingTaskId: null,
        pendingOperation: null,
      }));
      return response.task;
    } catch (error) {
      set({
        movingTaskId: null,
        pendingOperation: null,
        error: getApiErrorMessage(error, "Failed to move task."),
      });
      return null;
    }
  },

  deleteTask: async (workspaceId, taskId) => {
    set({ pendingOperation: { type: "delete", taskId } });
    try {
      await deleteTaskRequest(workspaceId, taskId);
      set((state) => ({
        tasks: state.tasks.filter((task) => task.id !== taskId),
        selectedTaskId:
          state.selectedTaskId === taskId ? null : state.selectedTaskId,
        unsavedTaskDraft:
          state.unsavedTaskDraft?.taskId === taskId
            ? null
            : state.unsavedTaskDraft,
        isEditingTask:
          state.selectedTaskId === taskId ? false : state.isEditingTask,
        pendingOperation: null,
      }));
    } catch (error) {
      set({ pendingOperation: null });
      throw error;
    }
  },

  selectTask: (taskId) =>
    set({
      selectedTaskId: taskId,
      isEditingTask: false,
      unsavedTaskDraft: null,
    }),

  setTaskDraftState: ({ isEditingTask = false, unsavedTaskDraft = null }) =>
    set({ isEditingTask, unsavedTaskDraft }),

  clearTaskDraftState: () =>
    set({ isEditingTask: false, unsavedTaskDraft: null }),

  resetTasks: () =>
    set({
      tasks: [],
      currentWorkspaceId: null,
      selectedTaskId: null,
      isEditingTask: false,
      unsavedTaskDraft: null,
      pendingOperation: null,
      isLoading: false,
      movingTaskId: null,
      error: "",
    }),
}));
