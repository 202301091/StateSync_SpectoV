import { api } from "@/lib/api";

export async function listSnapshotsRequest(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/snapshots`);
  return data;
}

export async function getSnapshotRequest(workspaceId, snapshotId) {
  const { data } = await api.get(
    `/workspaces/${workspaceId}/snapshots/${snapshotId}`
  );
  return data;
}

export async function createSnapshotRequest(workspaceId, payload) {
  const { data } = await api.post(
    `/workspaces/${workspaceId}/snapshots`,
    payload
  );
  return data;
}

export async function restoreSnapshotRequest(
  workspaceId,
  snapshotId,
  payload = {}
) {
  const { data } = await api.post(
    `/workspaces/${workspaceId}/snapshots/${snapshotId}/restore`,
    payload
  );
  return data;
}

export async function deleteSnapshotRequest(workspaceId, snapshotId) {
  const { data } = await api.delete(
    `/workspaces/${workspaceId}/snapshots/${snapshotId}`
  );
  return data;
}
