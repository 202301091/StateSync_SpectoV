import * as taskService from "../services/task.service.js";

export async function listTasksController(req, res) {
  const tasks = await taskService.listWorkspaceTasks(
    req.params.workspaceId,
    req.user.id
  );
  res.status(200).json({ success: true, tasks });
}

export async function createTaskController(req, res) {
  const task = await taskService.createWorkspaceTask(
    req.params.workspaceId,
    req.user.id,
    req.body
  );
  res.status(201).json({ success: true, task });
}

export async function updateTaskController(req, res) {
  const task = await taskService.updateWorkspaceTask(
    req.params.workspaceId,
    req.params.taskId,
    req.user.id,
    req.body
  );
  res.status(200).json({ success: true, task });
}

export async function deleteTaskController(req, res) {
  const result = await taskService.deleteWorkspaceTask(
    req.params.workspaceId,
    req.params.taskId,
    req.user.id
  );
  res.status(200).json({ success: true, deletedId: result.id });
}
