import { pool } from "../db/pool.js";
import {
  findContextByWorkspaceAndUser,
  upsertWorkspaceContext,
} from "../repositories/context.repository.js";
import { findNotesByWorkspaceId } from "../repositories/note.repository.js";
import {
  createSnapshot,
  deleteSnapshotByIdForUser,
  findSnapshotByIdForUser,
  findSnapshotsByWorkspaceId,
  getNextSnapshotVersion,
} from "../repositories/snapshot.repository.js";
import { findTasksByWorkspaceId } from "../repositories/task.repository.js";
import { ApiError } from "../utils/ApiError.js";
import {
  assertValidUuid,
  assertWorkspaceOwnership,
} from "../utils/ownership.js";
import { stripSensitiveFields, toCloudContextDto } from "./context.service.js";

export function toSnapshotDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    workspaceId: row.workspace_id,
    label: row.label,
    version: row.version,
    snapshotData: row.snapshot_data,
    createdAt: row.created_at,
  };
}

function sanitizeSnapshotData(rawData, workspaceId, meta) {
  const cleanTop = stripSensitiveFields(rawData);
  const rawContext =
    cleanTop.context && typeof cleanTop.context === "object"
      ? cleanTop.context
      : cleanTop;
  const cleanContext = {
    ...stripSensitiveFields(rawContext),
    workspaceId,
  };

  return {
    ...cleanTop,
    workspaceId,
    context: cleanContext,
    meta: {
      ...(cleanTop.meta && typeof cleanTop.meta === "object"
        ? stripSensitiveFields(cleanTop.meta)
        : {}),
      ...meta,
    },
  };
}

export async function listWorkspaceSnapshots(workspaceId, userId) {
  await assertWorkspaceOwnership(workspaceId, userId);
  const rows = await findSnapshotsByWorkspaceId(workspaceId, userId);
  return rows.map(toSnapshotDto);
}

export async function getWorkspaceSnapshotById(workspaceId, snapshotId, userId) {
  await assertWorkspaceOwnership(workspaceId, userId);
  assertValidUuid(snapshotId, "snapshot ID");
  const row = await findSnapshotByIdForUser(snapshotId, workspaceId, userId);
  if (!row) {
    throw new ApiError(404, "Snapshot not found.");
  }
  return toSnapshotDto(row);
}

export async function createWorkspaceSnapshot(workspaceId, userId, payload) {
  await assertWorkspaceOwnership(workspaceId, userId);

  const [tasks, notes] = await Promise.all([
    findTasksByWorkspaceId(workspaceId, userId),
    findNotesByWorkspaceId(workspaceId, userId),
  ]);

  const sanitizedData = sanitizeSnapshotData(payload.snapshotData, workspaceId, {
    deviceLabel: payload.deviceLabel || "web",
    taskCount: tasks.length,
    noteCount: notes.length,
    capturedAt: new Date().toISOString(),
  });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const nextVersion = await getNextSnapshotVersion(workspaceId, userId, client);
    const created = await createSnapshot(
      {
        userId,
        workspaceId,
        label: payload.label || `Checkpoint v${nextVersion}`,
        snapshotData: sanitizedData,
        version: nextVersion,
      },
      client
    );
    await client.query("COMMIT");
    return toSnapshotDto(created);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function restoreWorkspaceSnapshot(
  workspaceId,
  snapshotId,
  userId,
  { confirmOverwriteNewer = false, deviceLabel = "web" } = {}
) {
  await assertWorkspaceOwnership(workspaceId, userId);
  assertValidUuid(snapshotId, "snapshot ID");

  const snapshot = await findSnapshotByIdForUser(snapshotId, workspaceId, userId);
  if (!snapshot) {
    throw new ApiError(404, "Snapshot not found.");
  }

  const snapshotCreatedMs = new Date(snapshot.created_at).getTime();
  const [currentContext, tasks, notes] = await Promise.all([
    findContextByWorkspaceAndUser(workspaceId, userId),
    findTasksByWorkspaceId(workspaceId, userId),
    findNotesByWorkspaceId(workspaceId, userId),
  ]);

  const candidateTimestamps = [
    currentContext?.updated_at,
    ...tasks.map((t) => t.updated_at),
    ...notes.map((n) => n.updated_at),
  ]
    .filter(Boolean)
    .map((ts) => new Date(ts).getTime())
    .filter((ms) => Number.isFinite(ms));

  const latestCloudMs =
    candidateTimestamps.length > 0 ? Math.max(...candidateTimestamps) : 0;

  if (!confirmOverwriteNewer && latestCloudMs > snapshotCreatedMs) {
    throw new ApiError(
      409,
      "Newer cloud activity exists after this snapshot was saved. Confirm restore to load this checkpoint safely.",
      {
        code: "NEWER_CLOUD_STATE",
        snapshotId: snapshot.id,
        snapshotVersion: snapshot.version,
        snapshotLabel: snapshot.label,
        snapshotCreatedAt: snapshot.created_at,
        latestCloudUpdatedAt: new Date(latestCloudMs).toISOString(),
        currentContextVersion: currentContext?.version || null,
      }
    );
  }

  const rawContext =
    snapshot.snapshot_data?.context &&
    typeof snapshot.snapshot_data.context === "object"
      ? snapshot.snapshot_data.context
      : snapshot.snapshot_data || {};
  const cleanContext = stripSensitiveFields(rawContext);

  const savedContext = await upsertWorkspaceContext({
    userId,
    workspaceId,
    contextData: {
      ...cleanContext,
      workspaceId,
      restoredFromSnapshotId: snapshot.id,
      restoredFromVersion: snapshot.version,
      savedAt: new Date().toISOString(),
    },
    deviceLabel: deviceLabel || "web",
  });

  return {
    snapshot: toSnapshotDto(snapshot),
    cloudContext: toCloudContextDto(savedContext),
  };
}

export async function deleteWorkspaceSnapshot(workspaceId, snapshotId, userId) {
  await assertWorkspaceOwnership(workspaceId, userId);
  assertValidUuid(snapshotId, "snapshot ID");
  const deleted = await deleteSnapshotByIdForUser(
    snapshotId,
    workspaceId,
    userId
  );
  if (!deleted) {
    throw new ApiError(404, "Snapshot not found.");
  }
  return { id: deleted.id };
}
