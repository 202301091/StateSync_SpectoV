import { query } from "../db/pool.js";
import { ApiError } from "../utils/ApiError.js";

const NOTE_COLUMNS = `
  id, workspace_id, user_id, title, content, version, created_at, updated_at
`;

function getRunner(dbClient) {
  return dbClient ? dbClient.query.bind(dbClient) : query;
}

export async function findNotesByWorkspaceId(
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `SELECT ${NOTE_COLUMNS}
     FROM notes
     WHERE workspace_id = $1 AND user_id = $2
     ORDER BY updated_at DESC, created_at DESC`,
    [workspaceId, userId]
  );
  return rows;
}

export async function findNoteByIdForUser(
  noteId,
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `SELECT ${NOTE_COLUMNS}
     FROM notes
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     LIMIT 1`,
    [noteId, workspaceId, userId]
  );
  return rows[0] || null;
}

export async function createNote(
  { id = null, workspaceId, userId, title, content },
  dbClient = null
) {
  const run = getRunner(dbClient);
  if (id) {
    const { rows } = await run(
      `INSERT INTO notes (id, workspace_id, user_id, title, content)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO NOTHING
       RETURNING ${NOTE_COLUMNS}`,
      [id, workspaceId, userId, title, content]
    );
    if (rows[0]) {
      return rows[0];
    }
    const existing = await findNoteByIdForUser(id, workspaceId, userId, dbClient);
    if (existing) {
      return existing;
    }
    throw new ApiError(409, "Note ID already exists.");
  }

  const { rows } = await run(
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
  { title, content },
  dbClient = null,
  expectedVersion = null
) {
  const run = getRunner(dbClient);
  const params = [noteId, workspaceId, userId, title ?? null, content ?? null];
  let versionClause = "";
  if (expectedVersion !== null && expectedVersion !== undefined) {
    params.push(expectedVersion);
    versionClause = ` AND version = $${params.length}`;
  }

  const { rows } = await run(
    `UPDATE notes
     SET title = COALESCE($4, title),
         content = COALESCE($5, content),
         version = version + 1,
         updated_at = NOW()
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3${versionClause}
     RETURNING ${NOTE_COLUMNS}`,
    params
  );
  return rows[0] || null;
}

export async function deleteNoteByIdForUser(
  noteId,
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `DELETE FROM notes
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     RETURNING id`,
    [noteId, workspaceId, userId]
  );
  return rows[0] || null;
}

export async function replaceWorkspaceNotes(
  workspaceId,
  userId,
  notes = [],
  dbClient = null
) {
  const run = getRunner(dbClient);
  await run(`DELETE FROM notes WHERE workspace_id = $1 AND user_id = $2`, [
    workspaceId,
    userId,
  ]);

  const inserted = [];
  for (const note of notes) {
    const { rows } = await run(
      `INSERT INTO notes (
         id, workspace_id, user_id, title, content, version
       )
       VALUES (
         COALESCE($1::uuid, gen_random_uuid()),
         $2, $3, $4, $5, COALESCE($6, 1)
       )
       RETURNING ${NOTE_COLUMNS}`,
      [
        note.id || null,
        workspaceId,
        userId,
        note.title || "Untitled Note",
        note.content ?? "",
        Number.isInteger(note.version) ? note.version : 1,
      ]
    );
    if (rows[0]) {
      inserted.push(rows[0]);
    }
  }
  return inserted;
}
