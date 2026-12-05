import { query } from "../db/pool.js";

function getRunner(dbClient) {
  return dbClient ? dbClient.query.bind(dbClient) : query;
}

const SNAPSHOT_COLUMNS = `
  id, user_id, workspace_id, label, snapshot_data, version, created_at
`;

export async function findSnapshotsByWorkspaceId(
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `SELECT ${SNAPSHOT_COLUMNS}
     FROM workspace_snapshots
     WHERE workspace_id = $1 AND user_id = $2
     ORDER BY version DESC, created_at DESC`,
    [workspaceId, userId]
  );
  return rows;
}

export async function findSnapshotByIdForUser(
  snapshotId,
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `SELECT ${SNAPSHOT_COLUMNS}
     FROM workspace_snapshots
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     LIMIT 1`,
    [snapshotId, workspaceId, userId]
  );
  return rows[0] || null;
}

export async function getNextSnapshotVersion(
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `SELECT COALESCE(MAX(version), 0) + 1 AS next_version
     FROM workspace_snapshots
     WHERE workspace_id = $1 AND user_id = $2`,
    [workspaceId, userId]
  );
  return Number(rows[0]?.next_version || 1);
}

export async function createSnapshot(
  { userId, workspaceId, label = "Checkpoint", snapshotData, version = 1 },
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `INSERT INTO workspace_snapshots (user_id, workspace_id, label, snapshot_data, version)
     VALUES ($1, $2, $3, $4::jsonb, $5)
     RETURNING ${SNAPSHOT_COLUMNS}`,
    [userId, workspaceId, label, JSON.stringify(snapshotData), version]
  );
  return rows[0];
}

export async function deleteSnapshotByIdForUser(
  snapshotId,
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `DELETE FROM workspace_snapshots
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     RETURNING id`,
    [snapshotId, workspaceId, userId]
  );
  return rows[0] || null;
}
