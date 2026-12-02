import { Router } from "express";
import {
  createNoteController,
  deleteNoteController,
  listNotesController,
  updateNoteController,
} from "../controllers/note.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  createNoteBodySchema,
  updateNoteBodySchema,
} from "../validators/note.validator.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get("/", listNotesController);
router.post("/", validateBody(createNoteBodySchema), createNoteController);
router.patch("/:noteId", validateBody(updateNoteBodySchema), updateNoteController);
router.delete("/:noteId", deleteNoteController);

export default router;
