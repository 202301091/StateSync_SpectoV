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
  enqueuePendingOperation,
  generateClientId,
  isNavigatorOffline,
  isNetworkFailure,
} from "@/features/offline/offlineQueue";
import {
  createTaskRequest,
  deleteTaskRequest,
  listTasksRequest,
  updateTaskRequest,
} from "@/features/tasks/task.api";
import { useAuthStore } from "@/store/authStore";
import { makeConflictId, useConflictStore } from "@/store/conflictStore";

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

    if (isNavigatorOffline()) {
      set({ isLoading: false, error: "" });
      return cached;
    }

    try {
      const response = await listTasksRequest(workspaceId);
      if (userId) {
        await cacheTasks(userId, workspaceId, response.tasks);
      }
      const merged = userId
        ? await getCachedTasks(userId, workspaceId)
        : response.tasks;
      const finalTasks = merged.length > 0 ? merged : response.tasks;

      set((state) => ({
        tasks: finalTasks,
        isLoading: false,
        selectedTaskId: finalTasks.some((t) => t.id === state.selectedTaskId)
          ? state.selectedTaskId
          : null,
      }));
      return finalTasks;
    } catch (error) {
      if (isNetworkFailure(error) && cached.length >= 0) {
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

    const commitOfflineCreate = async () => {
      const now = new Date().toISOString();
      const localTask = {
        id: generateClientId(),
        workspaceId,
        userId,
        title: payload.title,
        description: payload.description ?? "",
        status: payload.status ?? "todo",
        priority: payload.priority ?? "medium",
        version: 1,
        createdAt: now,
        updatedAt: now,
        _localOnly: true,
      };

      set((state) => ({
        tasks: [localTask, ...state.tasks],
        unsavedTaskDraft: null,
        isEditingTask: false,
        pendingOperation: null,
      }));
      await upsertCachedTask(localTask);
      if (userId) {
        await deleteLocalDraft(userId, workspaceId, "task", "new");
        await enqueuePendingOperation({
          userId,
          workspaceId,
          entityType: "task",
          entityId: localTask.id,
          action: "create",
          payload: {
            id: localTask.id,
            title: localTask.title,
            description: localTask.description,
            status: localTask.status,
            priority: localTask.priority,
          },
          baseVersion: 0,
        });
      }
      return localTask;
    };

    if (isNavigatorOffline()) {
      return commitOfflineCreate();
    }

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
      if (isNetworkFailure(error)) {
        return commitOfflineCreate();
      }
      set({ pendingOperation: null });
      throw error;
    }
  },

  updateTask: async (workspaceId, taskId, payload) => {
    const userId = getUserId();
    const existingTask = get().tasks.find((t) => t.id === taskId);
    set({ pendingOperation: { type: "update", taskId } });

    const commitOfflineUpdate = async () => {
      const now = new Date().toISOString();
      const updatedTask = {
        ...(existingTask || { id: taskId, workspaceId, userId, version: 1 }),
        ...payload,
        updatedAt: now,
      };

      set((state) => ({
        tasks: state.tasks.map((task) =>
          task.id === taskId ? updatedTask : task
        ),
        unsavedTaskDraft: null,
        isEditingTask: false,
        pendingOperation: null,
      }));
      await upsertCachedTask(updatedTask);
      if (userId) {
        await deleteLocalDraft(userId, workspaceId, "task", taskId);
        await enqueuePendingOperation({
          userId,
          workspaceId,
          entityType: "task",
          entityId: taskId,
          action: "update",
          payload,
          baseVersion: existingTask?.version ?? 1,
        });
      }
      return updatedTask;
    };

    if (isNavigatorOffline()) {
      return commitOfflineUpdate();
    }

    try {
      const response = await updateTaskRequest(workspaceId, taskId, {
        ...payload,
        ...(typeof existingTask?.version === "number"
          ? { baseVersion: existingTask.version }
          : {}),
      });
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
      if (isNetworkFailure(error)) {
        return commitOfflineUpdate();
      }
      if (
        error?.response?.status === 409 &&
        error?.response?.data?.details?.code === "VERSION_CONFLICT" &&
        userId
      ) {
        const details = error.response.data.details;
        const conflictId = makeConflictId(userId, "task", taskId);
        await useConflictStore.getState().recordConflicts(userId, [
          {
            id: conflictId,
            opId: `rest_task_${Date.now()}`,
            workspaceId,
            entityType: "task",
            entityId: taskId,
            action: "update",
            localVersion: details.localVersion,
            serverVersion: details.serverVersion,
            localData: {
              ...(existingTask || {}),
              ...payload,
              id: taskId,
              workspaceId,
              version: details.localVersion,
            },
            localPayload: payload,
            serverData: details.serverData,
            message: error.response.data.message,
          },
        ]);
        useConflictStore.getState().openConflictModal(conflictId);
        set({ pendingOperation: null, error: error.response.data.message });
        return null;
      }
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
      const task = await get().updateTask(workspaceId, taskId, { status });
      set({ movingTaskId: null, pendingOperation: null });
      return task;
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
    const existingTask = get().tasks.find((t) => t.id === taskId);
    set({ pendingOperation: { type: "delete", taskId } });

    const commitOfflineDelete = async () => {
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
        await enqueuePendingOperation({
          userId,
          workspaceId,
          entityType: "task",
          entityId: taskId,
          action: "delete",
          payload: {},
          baseVersion: existingTask?.version ?? 1,
        });
      }
    };

    if (isNavigatorOffline()) {
      await commitOfflineDelete();
      return;
    }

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
      if (isNetworkFailure(error)) {
        await commitOfflineDelete();
        return;
      }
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
