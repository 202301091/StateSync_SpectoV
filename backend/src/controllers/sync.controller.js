import { processSyncBatch } from "../services/sync.service.js";

export async function syncOperationsController(req, res) {
  const outcome = await processSyncBatch(req.user.id, req.body.operations);
  res.status(200).json({
    success: true,
    ...outcome,
  });
}
