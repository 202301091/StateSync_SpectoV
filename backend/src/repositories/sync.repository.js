import { query } from "../db/pool.js";

function getRunner(dbClient) {
  return dbClient ? dbClient.query.bind(dbClient) : query;
}

export async function findSyncEventByOpId(userId, opId, dbClient = null) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `SELECT id, op_id, user_id, workspace_id, entity_type, entity_id, action, status, payload, created_at
     FROM sync_events
     WHERE user_id = $1 AND op_id = $2
     LIMIT 1`,
    [userId, opId]
  );
  return rows[0] || null;
}

export async function insertSyncEvent(
  {
    opId,
    userId,
    workspaceId,
    entityType,
    entityId = null,
    action,
    status = "applied",
    payload = {},
  },
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `INSERT INTO sync_events (
       op_id, user_id, workspace_id, entity_type, entity_id, action, status, payload
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
     ON CONFLICT (user_id, op_id) DO NOTHING
     RETURNING id, op_id, user_id, workspace_id, entity_type, entity_id, action, status, payload, created_at`,
    [
      opId,
      userId,
      workspaceId,
      entityType,
      entityId,
      action,
      status,
      JSON.stringify(payload || {}),
    ]
  );
  return rows[0] || null;
}
