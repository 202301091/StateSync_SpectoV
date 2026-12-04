import { pool } from "../db/pool.js";
import {
  findContextByWorkspaceAndUser,
  upsertWorkspaceContext,
} from "../repositories/context.repository.js";
import {
  createNote,
  deleteNoteByIdForUser,
  findNoteByIdForUser,
  updateNoteByIdForUser,
} from "../repositories/note.repository.js";
import {
  findSyncEventByOpId,
  insertSyncEvent,
} from "../repositories/sync.repository.js";
import {
  createTask,
  deleteTaskByIdForUser,
  findTaskByIdForUser,
  updateTaskByIdForUser,
} from "../repositories/task.repository.js";
import { findWorkspaceByIdForUser } from "../repositories/workspace.repository.js";
import { ApiError } from "../utils/ApiError.js";
import { upsertContextBodySchema } from "../validators/context.validator.js";
import {
  createNoteBodySchema,
  updateNoteBodySchema,
  uuidSchema as noteUuidSchema,
} from "../validators/note.validator.js";
import {
  createTaskBodySchema,
  updateTaskBodySchema,
  uuidSchema as taskUuidSchema,
} from "../validators/task.validator.js";
import { stripSensitiveFields, toCloudContextDto } from "./context.service.js";
import { toNoteDto } from "./note.service.js";
import { toTaskDto } from "./task.service.js";

function parseSchemaOrThrow(schema, input, fallbackMessage) {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiError(
      400,
      result.error.issues[0]?.message || fallbackMessage
    );
  }
  return result.data;
}

function assertUuidOrThrow(schema, value, label) {
  if (!value || !schema.safeParse(value).success) {
    throw new ApiError(400, `Invalid ${label}.`);
  }
}

function getEntityChainKey(op) {
  const targetId =
    op.entityType === "context"
      ? op.workspaceId
      : op.entityId || op.workspaceId;
  return `${op.entityType}:${targetId}`;
}

function resolveExpectedVersion(op, batchVersionChain) {
  if (op.force || op.baseVersion === undefined || op.baseVersion === null) {
    return null;
  }
  const chain = batchVersionChain.get(getEntityChainKey(op));
  if (chain && !chain.conflicted && op.baseVersion === chain.initialBaseVersion) {
    return chain.currentVersion;
  }
  return op.baseVersion;
}

function recordBatchChainSuccess(op, newVersion, batchVersionChain) {
  if (typeof newVersion !== "number") return;
  const key = getEntityChainKey(op);
  const existing = batchVersionChain.get(key);
  if (existing) {
    existing.currentVersion = newVersion;
  } else {
    batchVersionChain.set(key, {
      initialBaseVersion:
        op.action === "create" ? 1 : op.baseVersion ?? newVersion,
      currentVersion: newVersion,
      conflicted: false,
    });
  }
}

function markBatchChainConflict(op, batchVersionChain) {
  const key = getEntityChainKey(op);
  const existing = batchVersionChain.get(key);
  if (existing) {
    existing.conflicted = true;
  } else {
    batchVersionChain.set(key, {
      initialBaseVersion: op.baseVersion ?? null,
      currentVersion: null,
      conflicted: true,
    });
  }
}

async function applyTaskOperation(userId, op, client, expectedVersion) {
  if (op.action === "create") {
    if (op.entityId) {
      assertUuidOrThrow(taskUuidSchema, op.entityId, "task ID");
    }
    const payload = parseSchemaOrThrow(
      createTaskBodySchema,
      op.payload,
      "Invalid task create payload."
    );
    const created = await createTask(
      {
        id: op.entityId || null,
        workspaceId: op.workspaceId,
        userId,
        title: payload.title,
        description: payload.description ?? "",
        status: payload.status ?? "todo",
        priority: payload.priority ?? "medium",
      },
      client
    );
    return { entityId: created.id, entity: toTaskDto(created) };
  }

  if (op.action === "update") {
    assertUuidOrThrow(taskUuidSchema, op.entityId, "task ID");
    const payload = parseSchemaOrThrow(
      updateTaskBodySchema,
      op.payload,
      "Invalid task update payload."
    );
    const updated = await updateTaskByIdForUser(
      op.entityId,
      op.workspaceId,
      userId,
      payload,
      client,
      expectedVersion
    );
    if (!updated) {
      if (expectedVersion !== null) {
        const current = await findTaskByIdForUser(
          op.entityId,
          op.workspaceId,
          userId,
          client
        );
        if (current) {
          return {
            conflict: true,
            localVersion: op.baseVersion ?? expectedVersion,
            serverVersion: current.version,
            serverData: toTaskDto(current),
            message: `Task was modified on another device (local v${
              op.baseVersion ?? expectedVersion
            } vs cloud v${current.version}).`,
          };
        }
      }
      throw new ApiError(404, "Task not found.");
    }
    return { entityId: updated.id, entity: toTaskDto(updated) };
  }

  if (op.action === "delete") {
    assertUuidOrThrow(taskUuidSchema, op.entityId, "task ID");
    const deleted = await deleteTaskByIdForUser(
      op.entityId,
      op.workspaceId,
      userId,
      client
    );
    return {
      entityId: op.entityId,
      entity: { id: op.entityId, deleted: true, existed: Boolean(deleted) },
    };
  }

  throw new ApiError(400, `Unsupported action '${op.action}' for task.`);
}

async function applyNoteOperation(userId, op, client, expectedVersion) {
  if (op.action === "create") {
    if (op.entityId) {
      assertUuidOrThrow(noteUuidSchema, op.entityId, "note ID");
    }
    const payload = parseSchemaOrThrow(
      createNoteBodySchema,
      op.payload,
      "Invalid note create payload."
    );
    const created = await createNote(
      {
        id: op.entityId || null,
        workspaceId: op.workspaceId,
        userId,
        title: payload.title || "Untitled Note",
        content: payload.content ?? "",
      },
      client
    );
    return { entityId: created.id, entity: toNoteDto(created) };
  }

  if (op.action === "update") {
    assertUuidOrThrow(noteUuidSchema, op.entityId, "note ID");
    const payload = parseSchemaOrThrow(
      updateNoteBodySchema,
      op.payload,
      "Invalid note update payload."
    );
    const updated = await updateNoteByIdForUser(
      op.entityId,
      op.workspaceId,
      userId,
      payload,
      client,
      expectedVersion
    );
    if (!updated) {
      if (expectedVersion !== null) {
        const current = await findNoteByIdForUser(
          op.entityId,
          op.workspaceId,
          userId,
          client
        );
        if (current) {
          return {
            conflict: true,
            localVersion: op.baseVersion ?? expectedVersion,
            serverVersion: current.version,
            serverData: toNoteDto(current),
            message: `Note was modified on another device (local v${
              op.baseVersion ?? expectedVersion
            } vs cloud v${current.version}).`,
          };
        }
      }
      throw new ApiError(404, "Note not found.");
    }
    return { entityId: updated.id, entity: toNoteDto(updated) };
  }

  if (op.action === "delete") {
    assertUuidOrThrow(noteUuidSchema, op.entityId, "note ID");
    const deleted = await deleteNoteByIdForUser(
      op.entityId,
      op.workspaceId,
      userId,
      client
    );
    return {
      entityId: op.entityId,
      entity: { id: op.entityId, deleted: true, existed: Boolean(deleted) },
    };
  }

  throw new ApiError(400, `Unsupported action '${op.action}' for note.`);
}

async function applyContextOperation(userId, op, client, expectedVersion) {
  if (op.action !== "upsert" && op.action !== "update") {
    throw new ApiError(400, `Unsupported action '${op.action}' for context.`);
  }
  const payload = parseSchemaOrThrow(
    upsertContextBodySchema,
    op.payload,
    "Invalid context payload."
  );
  const cleanContext = stripSensitiveFields(payload.contextData);
  const saved = await upsertWorkspaceContext(
    {
      userId,
      workspaceId: op.workspaceId,
      contextData: { ...cleanContext, workspaceId: op.workspaceId },
      deviceLabel: payload.deviceLabel || "web",
      expectedVersion,
    },
    client
  );
  if (!saved && expectedVersion !== null) {
    const current = await findContextByWorkspaceAndUser(
      op.workspaceId,
      userId,
      client
    );
    if (current) {
      return {
        conflict: true,
        localVersion: op.baseVersion ?? expectedVersion,
        serverVersion: current.version,
        serverData: toCloudContextDto(current),
        message: `Workspace context was updated elsewhere (local v${
          op.baseVersion ?? expectedVersion
        } vs cloud v${current.version}).`,
      };
    }
  }
  return { entityId: saved.id, entity: toCloudContextDto(saved) };
}

async function applySingleOperation(userId, op, batchVersionChain) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingEvent = await findSyncEventByOpId(userId, op.opId, client);
    if (existingEvent) {
      await client.query("COMMIT");
      return {
        opId: op.opId,
        entityType: op.entityType,
        entityId: op.entityId || existingEvent.entity_id || null,
        action: op.action,
        status: "duplicate_skipped",
        message: "Operation already applied.",
      };
    }

    const workspace = await findWorkspaceByIdForUser(
      op.workspaceId,
      userId,
      client
    );
    if (!workspace) {
      await client.query("ROLLBACK");
      return {
        opId: op.opId,
        entityType: op.entityType,
        entityId: op.entityId || null,
        action: op.action,
        status: "rejected",
        message: "Workspace not found or access denied.",
      };
    }

    const expectedVersion = resolveExpectedVersion(op, batchVersionChain);

    let applied;
    if (op.entityType === "task") {
      applied = await applyTaskOperation(userId, op, client, expectedVersion);
    } else if (op.entityType === "note") {
      applied = await applyNoteOperation(userId, op, client, expectedVersion);
    } else if (op.entityType === "context") {
      applied = await applyContextOperation(
        userId,
        op,
        client,
        expectedVersion
      );
    } else {
      throw new ApiError(400, `Unsupported entityType '${op.entityType}'.`);
    }

    if (applied?.conflict) {
      await client.query("ROLLBACK");
      markBatchChainConflict(op, batchVersionChain);
      return {
        opId: op.opId,
        entityType: op.entityType,
        entityId: op.entityId || applied.serverData?.id || null,
        action: op.action,
        status: "conflict",
        localVersion: applied.localVersion,
        serverVersion: applied.serverVersion,
        serverData: applied.serverData,
        message: applied.message,
      };
    }

    const sanitizedPayload =
      op.entityType === "context" && op.payload?.contextData
        ? {
            ...op.payload,
            contextData: stripSensitiveFields(op.payload.contextData),
          }
        : op.payload || {};

    await insertSyncEvent(
      {
        opId: op.opId,
        userId,
        workspaceId: op.workspaceId,
        entityType: op.entityType,
        entityId: applied.entityId || op.entityId || null,
        action: op.action,
        status: "applied",
        payload: sanitizedPayload,
      },
      client
    );

    await client.query("COMMIT");

    recordBatchChainSuccess(op, applied.entity?.version, batchVersionChain);

    return {
      opId: op.opId,
      entityType: op.entityType,
      entityId: applied.entityId || op.entityId || null,
      action: op.action,
      status: "applied",
      entity: applied.entity,
    };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // Ignore rollback error if transaction was not active.
    }

    return {
      opId: op.opId,
      entityType: op.entityType,
      entityId: op.entityId || null,
      action: op.action,
      status: "failed",
      message: err?.message || "Failed to apply sync operation.",
      statusCode: err instanceof ApiError ? err.statusCode : 500,
    };
  } finally {
    client.release();
  }
}

/**
 * Process a batch of offline mutations sequentially inside per-operation PostgreSQL transactions.
 */
export async function processSyncBatch(userId, operations) {
  const results = [];
  const batchVersionChain = new Map();
  const summary = {
    total: operations.length,
    applied: 0,
    duplicateSkipped: 0,
    conflicts: 0,
    failed: 0,
    rejected: 0,
  };

  for (const op of operations) {
    const result = await applySingleOperation(userId, op, batchVersionChain);
    results.push(result);

    if (result.status === "applied") {
      summary.applied += 1;
    } else if (result.status === "duplicate_skipped") {
      summary.duplicateSkipped += 1;
    } else if (result.status === "conflict") {
      summary.conflicts += 1;
    } else if (result.status === "rejected") {
      summary.rejected += 1;
    } else {
      summary.failed += 1;
    }
  }

  return {
    results,
    summary,
    serverTime: new Date().toISOString(),
  };
}
