import { findWorkspaceByIdForUser } from "../repositories/workspace.repository.js";
import { ApiError } from "./ApiError.js";
import { z } from "zod";

const uuidSchema = z.string().uuid();

/**
 * Ensure a route parameter is a valid UUID or throw a 400 ApiError.
 */
export function assertValidUuid(value, label) {
  if (!uuidSchema.safeParse(value).success) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

/**
 * Verify that workspaceId is valid and belongs to userId before accessing child resources.
 */
export async function assertWorkspaceOwnership(workspaceId, userId) {
  assertValidUuid(workspaceId, "workspace ID");
  const workspace = await findWorkspaceByIdForUser(workspaceId, userId);
  if (!workspace) {
    throw new ApiError(404, "Workspace not found.");
  }
  return workspace;
}
