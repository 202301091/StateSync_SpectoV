import { Router } from "express";
import {
  loginController,
  loginWithOtpController,
  logoutController,
  meController,
  sendOtpController,
  signupController,
  verifyOtpController,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  loginBodySchema,
  sendOtpBodySchema,
  signupBodySchema,
  verifyOtpBodySchema,
} from "../validators/auth.validator.js";

const router = Router();

router.post("/otp/send", validateBody(sendOtpBodySchema), sendOtpController);
router.post("/otp/verify", validateBody(verifyOtpBodySchema), verifyOtpController);
router.post("/otp/login", validateBody(verifyOtpBodySchema), loginWithOtpController);
router.post("/signup", validateBody(signupBodySchema), signupController);
router.post("/login", validateBody(loginBodySchema), loginController);
router.post("/logout", logoutController);
router.get("/me", requireAuth, meController);

export default router;
