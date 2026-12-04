import { query } from "../db/pool.js";

const WORKSPACE_COLUMNS = `
  id, user_id, name, description, version, last_opened_at, created_at, updated_at
`;

export async function findWorkspacesByUserId(userId) {
  const { rows } = await query(
    `SELECT ${WORKSPACE_COLUMNS}
     FROM workspaces
     WHERE user_id = $1
     ORDER BY COALESCE(last_opened_at, updated_at) DESC, created_at DESC`,
    [userId]
  );
  return rows;
}

export async function findWorkspaceByIdForUser(
  workspaceId,
  userId,
  dbClient = null
) {
  const run = dbClient ? dbClient.query.bind(dbClient) : query;
  const { rows } = await run(
    `SELECT ${WORKSPACE_COLUMNS}
     FROM workspaces
     WHERE id = $1 AND user_id = $2
     LIMIT 1`,
    [workspaceId, userId]
  );
  return rows[0] || null;
}

export async function createWorkspace({ userId, name, description }) {
  const { rows } = await query(
    `INSERT INTO workspaces (user_id, name, description)
     VALUES ($1, $2, $3)
     RETURNING ${WORKSPACE_COLUMNS}`,
    [userId, name, description]
  );
  return rows[0];
}

export async function updateWorkspaceByIdForUser(
  workspaceId,
  userId,
  { name, description }
) {
  const { rows } = await query(
    `UPDATE workspaces
     SET name = COALESCE($3, name),
         description = COALESCE($4, description),
         version = version + 1,
         updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING ${WORKSPACE_COLUMNS}`,
    [workspaceId, userId, name ?? null, description ?? null]
  );
  return rows[0] || null;
}

export async function deleteWorkspaceByIdForUser(workspaceId, userId) {
  const { rows } = await query(
    `DELETE FROM workspaces
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [workspaceId, userId]
  );
  return rows[0] || null;
}

export async function touchWorkspaceOpened(workspaceId, userId) {
  const { rows } = await query(
    `UPDATE workspaces
     SET last_opened_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING ${WORKSPACE_COLUMNS}`,
    [workspaceId, userId]
  );
  return rows[0] || null;
}
