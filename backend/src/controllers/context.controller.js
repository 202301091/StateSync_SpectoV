import * as contextService from "../services/context.service.js";

export async function getWorkspaceContextController(req, res) {
  const cloudContext = await contextService.getWorkspaceCloudContext(
    req.params.workspaceId,
    req.user.id
  );
  res.status(200).json({ success: true, cloudContext });
}

export async function upsertWorkspaceContextController(req, res) {
  const cloudContext = await contextService.saveWorkspaceCloudContext(
    req.params.workspaceId,
    req.user.id,
    req.body
  );
  res.status(200).json({ success: true, cloudContext });
}

export async function getLatestRecoveryContextController(req, res) {
  const cloudContext = await contextService.getLatestCloudContextForUser(
    req.user.id
  );
  res.status(200).json({ success: true, cloudContext });
}
