import {
  createTask,
  deleteTaskByIdForUser,
  findTaskByIdForUser,
  findTasksByWorkspaceId,
  updateTaskByIdForUser,
} from "../repositories/task.repository.js";
import { ApiError } from "../utils/ApiError.js";
import {
  assertValidUuid,
  assertWorkspaceOwnership,
} from "../utils/ownership.js";

export function toTaskDto(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listWorkspaceTasks(workspaceId, userId) {
  await assertWorkspaceOwnership(workspaceId, userId);
  const rows = await findTasksByWorkspaceId(workspaceId, userId);
  return rows.map(toTaskDto);
}

export async function createWorkspaceTask(workspaceId, userId, payload) {
  await assertWorkspaceOwnership(workspaceId, userId);
  const created = await createTask({
    workspaceId,
    userId,
    title: payload.title,
    description: payload.description ?? "",
    status: payload.status ?? "todo",
    priority: payload.priority ?? "medium",
  });
  return toTaskDto(created);
}

export async function updateWorkspaceTask(workspaceId, taskId, userId, payload) {
  await assertWorkspaceOwnership(workspaceId, userId);
  assertValidUuid(taskId, "task ID");
  const expectedVersion =
    payload.baseVersion !== undefined ? payload.baseVersion : null;
  const updated = await updateTaskByIdForUser(
    taskId,
    workspaceId,
    userId,
    payload,
    null,
    expectedVersion
  );
  if (!updated) {
    if (expectedVersion !== null) {
      const current = await findTaskByIdForUser(taskId, workspaceId, userId);
      if (current) {
        throw new ApiError(
          409,
          `Task conflict detected (your v${expectedVersion}, cloud v${current.version}).`,
          {
            code: "VERSION_CONFLICT",
            entityType: "task",
            entityId: taskId,
            localVersion: expectedVersion,
            serverVersion: current.version,
            serverData: toTaskDto(current),
          }
        );
      }
    }
    throw new ApiError(404, "Task not found.");
  }
  return toTaskDto(updated);
}

export async function deleteWorkspaceTask(workspaceId, taskId, userId) {
  await assertWorkspaceOwnership(workspaceId, userId);
  assertValidUuid(taskId, "task ID");
  const deleted = await deleteTaskByIdForUser(taskId, workspaceId, userId);
  if (!deleted) {
    throw new ApiError(404, "Task not found.");
  }
  return { id: deleted.id };
}
