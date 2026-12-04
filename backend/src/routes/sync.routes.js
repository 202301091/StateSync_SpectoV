import { Router } from "express";
import { syncOperationsController } from "../controllers/sync.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { syncBatchBodySchema } from "../validators/sync.validator.js";

const router = Router();

router.use(requireAuth);

router.post(
  "/operations",
  validateBody(syncBatchBodySchema),
  syncOperationsController
);

export default router;
