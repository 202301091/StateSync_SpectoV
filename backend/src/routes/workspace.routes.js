import { Router } from "express";
import {
  createWorkspaceController,
  deleteWorkspaceController,
  getWorkspaceController,
  listWorkspacesController,
  openWorkspaceController,
  updateWorkspaceController,
} from "../controllers/workspace.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  createWorkspaceBodySchema,
  updateWorkspaceBodySchema,
} from "../validators/workspace.validator.js";
import contextRoutes from "./context.routes.js";
import noteRoutes from "./note.routes.js";
import snapshotRoutes from "./snapshot.routes.js";
import taskRoutes from "./task.routes.js";

const router = Router();

router.use(requireAuth);

router.use("/:workspaceId/tasks", taskRoutes);
router.use("/:workspaceId/notes", noteRoutes);
router.use("/:workspaceId/context", contextRoutes);
router.use("/:workspaceId/snapshots", snapshotRoutes);

router.get("/", listWorkspacesController);
router.post("/", validateBody(createWorkspaceBodySchema), createWorkspaceController);
router.get("/:id", getWorkspaceController);
router.patch("/:id", validateBody(updateWorkspaceBodySchema), updateWorkspaceController);
router.delete("/:id", deleteWorkspaceController);
router.post("/:id/open", openWorkspaceController);

export default router;
