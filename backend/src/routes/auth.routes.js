import { Router } from "express";
import {
  loginController,
  logoutController,
  meController,
  signupController,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  loginBodySchema,
  signupBodySchema,
} from "../validators/auth.validator.js";

const router = Router();

router.post("/signup", validateBody(signupBodySchema), signupController);
router.post("/login", validateBody(loginBodySchema), loginController);
router.post("/logout", logoutController);
router.get("/me", requireAuth, meController);

export default router;
