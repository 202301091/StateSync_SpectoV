import {
  createNote,
  deleteNoteByIdForUser,
  findNoteByIdForUser,
  findNotesByWorkspaceId,
  updateNoteByIdForUser,
} from "../repositories/note.repository.js";
import { ApiError } from "../utils/ApiError.js";
import {
  assertValidUuid,
  assertWorkspaceOwnership,
} from "../utils/ownership.js";

export function toNoteDto(row) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    userId: row.user_id,
    title: row.title,
    content: row.content,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listWorkspaceNotes(workspaceId, userId) {
  await assertWorkspaceOwnership(workspaceId, userId);
  const rows = await findNotesByWorkspaceId(workspaceId, userId);
  return rows.map(toNoteDto);
}

export async function createWorkspaceNote(workspaceId, userId, payload) {
  await assertWorkspaceOwnership(workspaceId, userId);
  const created = await createNote({
    workspaceId,
    userId,
    title: payload.title || "Untitled Note",
    content: payload.content ?? "",
  });
  return toNoteDto(created);
}

export async function updateWorkspaceNote(workspaceId, noteId, userId, payload) {
  await assertWorkspaceOwnership(workspaceId, userId);
  assertValidUuid(noteId, "note ID");
  const expectedVersion =
    payload.baseVersion !== undefined ? payload.baseVersion : null;
  const updated = await updateNoteByIdForUser(
    noteId,
    workspaceId,
    userId,
    payload,
    null,
    expectedVersion
  );
  if (!updated) {
    if (expectedVersion !== null) {
      const current = await findNoteByIdForUser(noteId, workspaceId, userId);
      if (current) {
        throw new ApiError(
          409,
          `Note conflict detected (your v${expectedVersion}, cloud v${current.version}).`,
          {
            code: "VERSION_CONFLICT",
            entityType: "note",
            entityId: noteId,
            localVersion: expectedVersion,
            serverVersion: current.version,
            serverData: toNoteDto(current),
          }
        );
      }
    }
    throw new ApiError(404, "Note not found.");
  }
  return toNoteDto(updated);
}

export async function deleteWorkspaceNote(workspaceId, noteId, userId) {
  await assertWorkspaceOwnership(workspaceId, userId);
  assertValidUuid(noteId, "note ID");
  const deleted = await deleteNoteByIdForUser(noteId, workspaceId, userId);
  if (!deleted) {
    throw new ApiError(404, "Note not found.");
  }
  return { id: deleted.id };
}
