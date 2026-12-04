import { api } from "@/lib/api";

export async function getLatestCloudContextRequest() {
  const { data } = await api.get("/recovery/latest");
  return data;
}

export async function getWorkspaceCloudContextRequest(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/context`);
  return data;
}

export async function saveWorkspaceCloudContextRequest(
  workspaceId,
  contextData,
  deviceLabel = "web",
  baseVersion = null
) {
  const { data } = await api.put(`/workspaces/${workspaceId}/context`, {
    contextData,
    deviceLabel,
    ...(typeof baseVersion === "number" ? { baseVersion } : {}),
  });
  return data;
}
