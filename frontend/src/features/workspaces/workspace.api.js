import { api } from "@/lib/api";

export async function listWorkspacesRequest() {
  const { data } = await api.get("/workspaces");
  return data;
}

export async function getWorkspaceRequest(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}`);
  return data;
}

export async function createWorkspaceRequest(payload) {
  const { data } = await api.post("/workspaces", payload);
  return data;
}

export async function updateWorkspaceRequest(workspaceId, payload) {
  const { data } = await api.patch(`/workspaces/${workspaceId}`, payload);
  return data;
}

export async function deleteWorkspaceRequest(workspaceId) {
  const { data } = await api.delete(`/workspaces/${workspaceId}`);
  return data;
}

export async function openWorkspaceRequest(workspaceId) {
  const { data } = await api.post(`/workspaces/${workspaceId}/open`);
  return data;
}
