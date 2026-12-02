import { query } from "../db/pool.js";

const NOTE_COLUMNS = `
  id, workspace_id, user_id, title, content, version, created_at, updated_at
`;

export async function findNotesByWorkspaceId(workspaceId, userId) {
  const { rows } = await query(
    `SELECT ${NOTE_COLUMNS}
     FROM notes
     WHERE workspace_id = $1 AND user_id = $2
     ORDER BY updated_at DESC, created_at DESC`,
    [workspaceId, userId]
  );
  return rows;
}

export async function createNote({ workspaceId, userId, title, content }) {
  const { rows } = await query(
    `INSERT INTO notes (workspace_id, user_id, title, content)
     VALUES ($1, $2, $3, $4)
     RETURNING ${NOTE_COLUMNS}`,
    [workspaceId, userId, title, content]
  );
  return rows[0];
}

export async function updateNoteByIdForUser(
  noteId,
  workspaceId,
  userId,
  { title, content }
) {
  const { rows } = await query(
    `UPDATE notes
     SET title = COALESCE($4, title),
         content = COALESCE($5, content),
         version = version + 1,
         updated_at = NOW()
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     RETURNING ${NOTE_COLUMNS}`,
    [noteId, workspaceId, userId, title ?? null, content ?? null]
  );
  return rows[0] || null;
}

export async function deleteNoteByIdForUser(noteId, workspaceId, userId) {
  const { rows } = await query(
    `DELETE FROM notes
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     RETURNING id`,
    [noteId, workspaceId, userId]
  );
  return rows[0] || null;
}
