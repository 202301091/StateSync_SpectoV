import { api } from "@/lib/api";

export async function listTasksRequest(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/tasks`);
  return data;
}

export async function createTaskRequest(workspaceId, payload) {
  const { data } = await api.post(`/workspaces/${workspaceId}/tasks`, payload);
  return data;
}

export async function updateTaskRequest(workspaceId, taskId, payload) {
  const { data } = await api.patch(
    `/workspaces/${workspaceId}/tasks/${taskId}`,
    payload
  );
  return data;
}

export async function deleteTaskRequest(workspaceId, taskId) {
  const { data } = await api.delete(
    `/workspaces/${workspaceId}/tasks/${taskId}`
  );
  return data;
}
