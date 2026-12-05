import * as snapshotService from "../services/snapshot.service.js";

export async function listSnapshotsController(req, res) {
  const snapshots = await snapshotService.listWorkspaceSnapshots(
    req.params.workspaceId,
    req.user.id
  );
  res.status(200).json({ success: true, snapshots });
}

export async function getSnapshotController(req, res) {
  const snapshot = await snapshotService.getWorkspaceSnapshotById(
    req.params.workspaceId,
    req.params.snapshotId,
    req.user.id
  );
  res.status(200).json({ success: true, snapshot });
}

export async function createSnapshotController(req, res) {
  const snapshot = await snapshotService.createWorkspaceSnapshot(
    req.params.workspaceId,
    req.user.id,
    req.body
  );
  res.status(201).json({ success: true, snapshot });
}

export async function restoreSnapshotController(req, res) {
  const result = await snapshotService.restoreWorkspaceSnapshot(
    req.params.workspaceId,
    req.params.snapshotId,
    req.user.id,
    req.body
  );
  res.status(200).json({ success: true, ...result });
}

export async function deleteSnapshotController(req, res) {
  const result = await snapshotService.deleteWorkspaceSnapshot(
    req.params.workspaceId,
    req.params.snapshotId,
    req.user.id
  );
  res.status(200).json({ success: true, deletedId: result.id });
}
