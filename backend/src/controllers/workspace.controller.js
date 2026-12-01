import * as workspaceService from "../services/workspace.service.js";

export async function listWorkspacesController(req, res) {
  const workspaces = await workspaceService.listUserWorkspaces(req.user.id);
  res.status(200).json({ success: true, workspaces });
}

export async function getWorkspaceController(req, res) {
  const workspace = await workspaceService.getUserWorkspace(
    req.params.id,
    req.user.id
  );
  res.status(200).json({ success: true, workspace });
}

export async function createWorkspaceController(req, res) {
  const workspace = await workspaceService.createUserWorkspace(
    req.user.id,
    req.body
  );
  res.status(201).json({ success: true, workspace });
}

export async function updateWorkspaceController(req, res) {
  const workspace = await workspaceService.updateUserWorkspace(
    req.params.id,
    req.user.id,
    req.body
  );
  res.status(200).json({ success: true, workspace });
}

export async function deleteWorkspaceController(req, res) {
  const result = await workspaceService.deleteUserWorkspace(
    req.params.id,
    req.user.id
  );
  res.status(200).json({ success: true, deletedId: result.id });
}

export async function openWorkspaceController(req, res) {
  const workspace = await workspaceService.openUserWorkspace(
    req.params.id,
    req.user.id
  );
  res.status(200).json({ success: true, workspace });
}
