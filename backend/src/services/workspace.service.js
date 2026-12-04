import {
  createWorkspace,
  deleteWorkspaceByIdForUser,
  findWorkspaceByIdForUser,
  findWorkspacesByUserId,
  touchWorkspaceOpened,
  updateWorkspaceByIdForUser,
} from "../repositories/workspace.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { workspaceIdParamSchema } from "../validators/workspace.validator.js";

function toWorkspaceDto(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    description: row.description,
    version: row.version,
    lastOpenedAt: row.last_opened_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function assertValidWorkspaceId(workspaceId) {
  const parsed = workspaceIdParamSchema.safeParse(workspaceId);
  if (!parsed.success) {
    throw new ApiError(400, "Invalid workspace ID.");
  }
}

export async function listUserWorkspaces(userId) {
  const rows = await findWorkspacesByUserId(userId);
  return rows.map(toWorkspaceDto);
}

export async function getUserWorkspace(workspaceId, userId) {
  assertValidWorkspaceId(workspaceId);
  const workspace = await findWorkspaceByIdForUser(workspaceId, userId);
  if (!workspace) {
    throw new ApiError(404, "Workspace not found.");
  }
  return toWorkspaceDto(workspace);
}

export async function createUserWorkspace(userId, payload) {
  const created = await createWorkspace({
    userId,
    name: payload.name,
    description: payload.description ?? "",
  });
  return toWorkspaceDto(created);
}

export async function updateUserWorkspace(workspaceId, userId, payload) {
  assertValidWorkspaceId(workspaceId);
  const updated = await updateWorkspaceByIdForUser(workspaceId, userId, payload);
  if (!updated) {
    throw new ApiError(404, "Workspace not found.");
  }
  return toWorkspaceDto(updated);
}

export async function deleteUserWorkspace(workspaceId, userId) {
  assertValidWorkspaceId(workspaceId);
  const deleted = await deleteWorkspaceByIdForUser(workspaceId, userId);
  if (!deleted) {
    throw new ApiError(404, "Workspace not found.");
  }
  return { id: deleted.id };
}

export async function openUserWorkspace(workspaceId, userId) {
  assertValidWorkspaceId(workspaceId);
  const opened = await touchWorkspaceOpened(workspaceId, userId);
  if (!opened) {
    throw new ApiError(404, "Workspace not found.");
  }
  return toWorkspaceDto(opened);
}
