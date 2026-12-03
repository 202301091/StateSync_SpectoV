import { create } from "zustand";
import { getApiErrorMessage } from "@/lib/api";
import {
  cacheTasks,
  deleteCachedTask,
  deleteLocalDraft,
  getCachedTasks,
  saveLocalDraft,
  upsertCachedTask,
} from "@/features/localPersistence/localRepository";
import {
  createTaskRequest,
  deleteTaskRequest,
  listTasksRequest,
  updateTaskRequest,
} from "@/features/tasks/task.api";
import { useAuthStore } from "@/store/authStore";

function getUserId() {
  return useAuthStore.getState().user?.id || null;
}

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
    const userId = getUserId();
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

    const cached = userId ? await getCachedTasks(userId, workspaceId) : [];
    if (cached.length > 0) {
      set({ tasks: cached });
    }

    try {
      const response = await listTasksRequest(workspaceId);
      set((state) => ({
        tasks: response.tasks,
        isLoading: false,
        selectedTaskId: response.tasks.some((t) => t.id === state.selectedTaskId)
          ? state.selectedTaskId
          : null,
      }));
      if (userId) {
        await cacheTasks(userId, workspaceId, response.tasks);
      }
      return response.tasks;
    } catch (error) {
      if (!error?.response && cached.length > 0) {
        set({ isLoading: false, error: "" });
        return cached;
      }
      set({
        isLoading: false,
        error: getApiErrorMessage(error, "Failed to load tasks."),
      });
      return null;
    }
  },

  createTask: async (workspaceId, payload) => {
    const userId = getUserId();
    set({ pendingOperation: { type: "create", taskId: null } });
    try {
      const response = await createTaskRequest(workspaceId, payload);
      set((state) => ({
        tasks: [response.task, ...state.tasks],
        unsavedTaskDraft: null,
        isEditingTask: false,
        pendingOperation: null,
      }));
      await upsertCachedTask(response.task);
      if (userId) {
        await deleteLocalDraft(userId, workspaceId, "task", "new");
      }
      return response.task;
    } catch (error) {
      set({ pendingOperation: null });
      throw error;
    }
  },

  updateTask: async (workspaceId, taskId, payload) => {
    const userId = getUserId();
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
      await upsertCachedTask(response.task);
      if (userId) {
        await deleteLocalDraft(userId, workspaceId, "task", taskId);
      }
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
      await upsertCachedTask(response.task);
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
    const userId = getUserId();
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
      await deleteCachedTask(taskId);
      if (userId) {
        await deleteLocalDraft(userId, workspaceId, "task", taskId);
      }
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

  setTaskDraftState: ({ isEditingTask = false, unsavedTaskDraft = null }) => {
    set({ isEditingTask, unsavedTaskDraft });
    const userId = getUserId();
    const workspaceId = get().currentWorkspaceId;
    if (userId && workspaceId && unsavedTaskDraft) {
      const entityId = unsavedTaskDraft.taskId || "new";
      saveLocalDraft(userId, workspaceId, "task", entityId, {
        mode: unsavedTaskDraft.mode,
        taskId: unsavedTaskDraft.taskId,
        values: unsavedTaskDraft.values,
        isDirty: true,
      });
    }
  },

  clearTaskDraftState: () => {
    const prev = get().unsavedTaskDraft;
    const workspaceId = get().currentWorkspaceId;
    const userId = getUserId();
    set({ isEditingTask: false, unsavedTaskDraft: null });
    if (userId && workspaceId && prev) {
      deleteLocalDraft(userId, workspaceId, "task", prev.taskId || "new");
    }
  },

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
