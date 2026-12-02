import { create } from "zustand";
import { getApiErrorMessage } from "@/lib/api";
import {
  createTaskRequest,
  deleteTaskRequest,
  listTasksRequest,
  updateTaskRequest,
} from "@/features/tasks/task.api";

export const useTaskStore = create((set) => ({
  tasks: [],
  currentWorkspaceId: null,
  selectedTaskId: null,
  isLoading: false,
  movingTaskId: null,
  error: "",

  fetchTasks: async (workspaceId) => {
    set({
      isLoading: true,
      error: "",
      currentWorkspaceId: workspaceId,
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
    const response = await createTaskRequest(workspaceId, payload);
    set((state) => ({
      tasks: [response.task, ...state.tasks],
    }));
    return response.task;
  },

  updateTask: async (workspaceId, taskId, payload) => {
    const response = await updateTaskRequest(workspaceId, taskId, payload);
    set((state) => ({
      tasks: state.tasks.map((task) =>
        task.id === taskId ? response.task : task
      ),
    }));
    return response.task;
  },

  moveTaskStatus: async (workspaceId, taskId, status) => {
    set({ movingTaskId: taskId, error: "" });
    try {
      const response = await updateTaskRequest(workspaceId, taskId, { status });
      set((state) => ({
        tasks: state.tasks.map((task) =>
          task.id === taskId ? response.task : task
        ),
        movingTaskId: null,
      }));
      return response.task;
    } catch (error) {
      set({
        movingTaskId: null,
        error: getApiErrorMessage(error, "Failed to move task."),
      });
      return null;
    }
  },

  deleteTask: async (workspaceId, taskId) => {
    await deleteTaskRequest(workspaceId, taskId);
    set((state) => ({
      tasks: state.tasks.filter((task) => task.id !== taskId),
      selectedTaskId:
        state.selectedTaskId === taskId ? null : state.selectedTaskId,
    }));
  },

  selectTask: (taskId) => set({ selectedTaskId: taskId }),

  resetTasks: () =>
    set({
      tasks: [],
      currentWorkspaceId: null,
      selectedTaskId: null,
      isLoading: false,
      movingTaskId: null,
      error: "",
    }),
}));
