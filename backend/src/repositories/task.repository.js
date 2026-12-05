import { query } from "../db/pool.js";
import { ApiError } from "../utils/ApiError.js";

const TASK_COLUMNS = `
  id, workspace_id, user_id, title, description, status, priority, version, created_at, updated_at
`;

function getRunner(dbClient) {
  return dbClient ? dbClient.query.bind(dbClient) : query;
}

export async function findTasksByWorkspaceId(
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `SELECT ${TASK_COLUMNS}
     FROM tasks
     WHERE workspace_id = $1 AND user_id = $2
     ORDER BY updated_at DESC, created_at DESC`,
    [workspaceId, userId]
  );
  return rows;
}

export async function findTaskByIdForUser(
  taskId,
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `SELECT ${TASK_COLUMNS}
     FROM tasks
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     LIMIT 1`,
    [taskId, workspaceId, userId]
  );
  return rows[0] || null;
}

export async function createTask(
  { id = null, workspaceId, userId, title, description, status, priority },
  dbClient = null
) {
  const run = getRunner(dbClient);
  if (id) {
    const { rows } = await run(
      `INSERT INTO tasks (id, workspace_id, user_id, title, description, status, priority)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO NOTHING
       RETURNING ${TASK_COLUMNS}`,
      [id, workspaceId, userId, title, description, status, priority]
    );
    if (rows[0]) {
      return rows[0];
    }
    const existing = await findTaskByIdForUser(id, workspaceId, userId, dbClient);
    if (existing) {
      return existing;
    }
    throw new ApiError(409, "Task ID already exists.");
  }

  const { rows } = await run(
    `INSERT INTO tasks (workspace_id, user_id, title, description, status, priority)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${TASK_COLUMNS}`,
    [workspaceId, userId, title, description, status, priority]
  );
  return rows[0];
}

export async function updateTaskByIdForUser(
  taskId,
  workspaceId,
  userId,
  { title, description, status, priority },
  dbClient = null,
  expectedVersion = null
) {
  const run = getRunner(dbClient);
  const params = [
    taskId,
    workspaceId,
    userId,
    title ?? null,
    description ?? null,
    status ?? null,
    priority ?? null,
  ];
  let versionClause = "";
  if (expectedVersion !== null && expectedVersion !== undefined) {
    params.push(expectedVersion);
    versionClause = ` AND version = $${params.length}`;
  }

  const { rows } = await run(
    `UPDATE tasks
     SET title = COALESCE($4, title),
         description = COALESCE($5, description),
         status = COALESCE($6, status),
         priority = COALESCE($7, priority),
         version = version + 1,
         updated_at = NOW()
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3${versionClause}
     RETURNING ${TASK_COLUMNS}`,
    params
  );
  return rows[0] || null;
}

export async function deleteTaskByIdForUser(
  taskId,
  workspaceId,
  userId,
  dbClient = null
) {
  const run = getRunner(dbClient);
  const { rows } = await run(
    `DELETE FROM tasks
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     RETURNING id`,
    [taskId, workspaceId, userId]
  );
  return rows[0] || null;
}

export async function replaceWorkspaceTasks(
  workspaceId,
  userId,
  tasks = [],
  dbClient = null
) {
  const run = getRunner(dbClient);
  await run(`DELETE FROM tasks WHERE workspace_id = $1 AND user_id = $2`, [
    workspaceId,
    userId,
  ]);

  const inserted = [];
  for (const task of tasks) {
    const { rows } = await run(
      `INSERT INTO tasks (
         id, workspace_id, user_id, title, description, status, priority, version
       )
       VALUES (
         COALESCE($1::uuid, gen_random_uuid()),
         $2, $3, $4, $5, $6, $7, COALESCE($8, 1)
       )
       RETURNING ${TASK_COLUMNS}`,
      [
        task.id || null,
        workspaceId,
        userId,
        task.title || "Untitled Task",
        task.description ?? "",
        task.status || "todo",
        task.priority || "medium",
        Number.isInteger(task.version) ? task.version : 1,
      ]
    );
    if (rows[0]) {
      inserted.push(rows[0]);
    }
  }
  return inserted;
}
