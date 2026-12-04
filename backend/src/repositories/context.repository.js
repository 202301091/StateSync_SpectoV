import { query } from "../db/pool.js";

export async function findContextByWorkspaceAndUser(
  workspaceId,
  userId,
  dbClient = null
) {
  const run = dbClient ? dbClient.query.bind(dbClient) : query;
  const { rows } = await run(
    `SELECT c.id, c.user_id, c.workspace_id, w.name AS workspace_name,
            c.context_data, c.version, c.device_label, c.updated_at
     FROM workspace_contexts c
     INNER JOIN workspaces w ON w.id = c.workspace_id
     WHERE c.workspace_id = $1 AND c.user_id = $2
     LIMIT 1`,
    [workspaceId, userId]
  );
  return rows[0] || null;
}

export async function findLatestContextByUser(userId) {
  const { rows } = await query(
    `SELECT c.id, c.user_id, c.workspace_id, w.name AS workspace_name,
            c.context_data, c.version, c.device_label, c.updated_at
     FROM workspace_contexts c
     INNER JOIN workspaces w ON w.id = c.workspace_id
     WHERE c.user_id = $1 AND w.user_id = $1
     ORDER BY c.updated_at DESC
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

export async function upsertWorkspaceContext(
  {
    userId,
    workspaceId,
    contextData,
    deviceLabel = "web",
    expectedVersion = null,
  },
  dbClient = null
) {
  const run = dbClient ? dbClient.query.bind(dbClient) : query;

  if (expectedVersion !== null && expectedVersion !== undefined) {
    if (expectedVersion === 0) {
      const { rows } = await run(
        `INSERT INTO workspace_contexts (user_id, workspace_id, context_data, device_label)
         VALUES ($1, $2, $3::jsonb, $4)
         ON CONFLICT (user_id, workspace_id) DO NOTHING
         RETURNING id, user_id, workspace_id, context_data, version, device_label, updated_at`,
        [userId, workspaceId, JSON.stringify(contextData), deviceLabel]
      );
      return rows[0] || null;
    }

    const { rows } = await run(
      `INSERT INTO workspace_contexts (user_id, workspace_id, context_data, device_label)
       VALUES ($1, $2, $3::jsonb, $4)
       ON CONFLICT (user_id, workspace_id)
       DO UPDATE SET
         context_data = EXCLUDED.context_data,
         device_label = EXCLUDED.device_label,
         version = workspace_contexts.version + 1,
         updated_at = NOW()
       WHERE workspace_contexts.version = $5
       RETURNING id, user_id, workspace_id, context_data, version, device_label, updated_at`,
      [
        userId,
        workspaceId,
        JSON.stringify(contextData),
        deviceLabel,
        expectedVersion,
      ]
    );
    return rows[0] || null;
  }

  const { rows } = await run(
    `INSERT INTO workspace_contexts (user_id, workspace_id, context_data, device_label)
     VALUES ($1, $2, $3::jsonb, $4)
     ON CONFLICT (user_id, workspace_id)
     DO UPDATE SET
       context_data = EXCLUDED.context_data,
       device_label = EXCLUDED.device_label,
       version = workspace_contexts.version + 1,
       updated_at = NOW()
     RETURNING id, user_id, workspace_id, context_data, version, device_label, updated_at`,
    [userId, workspaceId, JSON.stringify(contextData), deviceLabel]
  );
  return rows[0];
}
