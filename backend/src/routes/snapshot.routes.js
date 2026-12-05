import { Router } from "express";
import {
  createSnapshotController,
  deleteSnapshotController,
  getSnapshotController,
  listSnapshotsController,
  restoreSnapshotController,
} from "../controllers/snapshot.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  createSnapshotBodySchema,
  restoreSnapshotBodySchema,
} from "../validators/snapshot.validator.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", listSnapshotsController);
router.post("/", validateBody(createSnapshotBodySchema), createSnapshotController);
router.get("/:snapshotId", getSnapshotController);
router.post(
  "/:snapshotId/restore",
  validateBody(restoreSnapshotBodySchema),
  restoreSnapshotController
);
router.delete("/:snapshotId", deleteSnapshotController);

export default router;
