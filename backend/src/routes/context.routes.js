import { Router } from "express";
import {
  getWorkspaceContextController,
  upsertWorkspaceContextController,
} from "../controllers/context.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { upsertContextBodySchema } from "../validators/context.validator.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", getWorkspaceContextController);
router.put("/", validateBody(upsertContextBodySchema), upsertWorkspaceContextController);

export default router;
