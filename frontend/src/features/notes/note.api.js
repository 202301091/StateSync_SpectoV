import { api } from "@/lib/api";

export async function listNotesRequest(workspaceId) {
  const { data } = await api.get(`/workspaces/${workspaceId}/notes`);
  return data;
}

export async function createNoteRequest(workspaceId, payload) {
  const { data } = await api.post(`/workspaces/${workspaceId}/notes`, payload);
  return data;
}

export async function updateNoteRequest(workspaceId, noteId, payload) {
  const { data } = await api.patch(
    `/workspaces/${workspaceId}/notes/${noteId}`,
    payload
  );
  return data;
}

export async function deleteNoteRequest(workspaceId, noteId) {
  const { data } = await api.delete(
    `/workspaces/${workspaceId}/notes/${noteId}`
  );
  return data;
}
