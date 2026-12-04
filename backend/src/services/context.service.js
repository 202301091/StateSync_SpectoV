import {
  findContextByWorkspaceAndUser,
  findLatestContextByUser,
  upsertWorkspaceContext,
} from "../repositories/context.repository.js";
import { assertWorkspaceOwnership } from "../utils/ownership.js";

const SENSITIVE_KEYS = new Set([
  "token",
  "jwt",
  "password",
  "passwordHash",
  "permissions",
  "cookie",
]);

export function stripSensitiveFields(raw) {
  if (!raw || typeof raw !== "object") return {};
  const clean = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!SENSITIVE_KEYS.has(key)) {
      clean[key] = value;
    }
  }
  return clean;
}

export function toCloudContextDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    workspaceId: row.workspace_id,
    ...(row.workspace_name ? { workspaceName: row.workspace_name } : {}),
    contextData: row.context_data,
    version: row.version,
    deviceLabel: row.device_label,
    updatedAt: row.updated_at,
  };
}

export async function getWorkspaceCloudContext(workspaceId, userId) {
  await assertWorkspaceOwnership(workspaceId, userId);
  const row = await findContextByWorkspaceAndUser(workspaceId, userId);
  return toCloudContextDto(row);
}

export async function saveWorkspaceCloudContext(workspaceId, userId, payload) {
  await assertWorkspaceOwnership(workspaceId, userId);
  const cleanContext = stripSensitiveFields(payload.contextData);
  const saved = await upsertWorkspaceContext({
    userId,
    workspaceId,
    contextData: { ...cleanContext, workspaceId },
    deviceLabel: payload.deviceLabel || "web",
  });
  return toCloudContextDto(saved);
}

export async function getLatestCloudContextForUser(userId) {
  const row = await findLatestContextByUser(userId);
  return toCloudContextDto(row);
}
