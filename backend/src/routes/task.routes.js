import { Router } from "express";
import {
  createTaskController,
  deleteTaskController,
  listTasksController,
  updateTaskController,
} from "../controllers/task.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  createTaskBodySchema,
  updateTaskBodySchema,
} from "../validators/task.validator.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", listTasksController);
router.post("/", validateBody(createTaskBodySchema), createTaskController);
router.patch("/:taskId", validateBody(updateTaskBodySchema), updateTaskController);
router.delete("/:taskId", deleteTaskController);

export default router;
