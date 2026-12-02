import { findWorkspaceByIdForUser } from "../repositories/workspace.repository.js";
import {
  createTask,
  deleteTaskByIdForUser,
  findTasksByWorkspaceId,
  updateTaskByIdForUser,
} from "../repositories/task.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { uuidSchema } from "../validators/task.validator.js";

function toTaskDto(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function assertValidUuid(value, label) {
  if (!uuidSchema.safeParse(value).success) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

async function assertWorkspaceOwnership(workspaceId, userId) {
  assertValidUuid(workspaceId, "workspace ID");
  const workspace = await findWorkspaceByIdForUser(workspaceId, userId);
  if (!workspace) {
    throw new ApiError(404, "Workspace not found.");
  }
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
  const updated = await updateTaskByIdForUser(
    taskId,
    workspaceId,
    userId,
    payload
  );
  if (!updated) {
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
