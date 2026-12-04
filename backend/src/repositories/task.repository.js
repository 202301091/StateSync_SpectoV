import { query } from "../db/pool.js";

const TASK_COLUMNS = `
  id, workspace_id, user_id, title, description, status, priority, version, created_at, updated_at
`;

export async function findTasksByWorkspaceId(workspaceId, userId) {
  const { rows } = await query(
    `SELECT ${TASK_COLUMNS}
     FROM tasks
     WHERE workspace_id = $1 AND user_id = $2
     ORDER BY updated_at DESC, created_at DESC`,
    [workspaceId, userId]
  );
  return rows;
}

export async function createTask({
  workspaceId,
  userId,
  title,
  description,
  status,
  priority,
}) {
  const { rows } = await query(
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
  { title, description, status, priority }
) {
  const { rows } = await query(
    `UPDATE tasks
     SET title = COALESCE($4, title),
         description = COALESCE($5, description),
         status = COALESCE($6, status),
         priority = COALESCE($7, priority),
         version = version + 1,
         updated_at = NOW()
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     RETURNING ${TASK_COLUMNS}`,
    [
      taskId,
      workspaceId,
      userId,
      title ?? null,
      description ?? null,
      status ?? null,
      priority ?? null,
    ]
  );
  return rows[0] || null;
}

export async function deleteTaskByIdForUser(taskId, workspaceId, userId) {
  const { rows } = await query(
    `DELETE FROM tasks
     WHERE id = $1 AND workspace_id = $2 AND user_id = $3
     RETURNING id`,
    [taskId, workspaceId, userId]
  );
  return rows[0] || null;
}
