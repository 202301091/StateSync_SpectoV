import { Router } from "express";
import { getLatestRecoveryContextController } from "../controllers/context.controller.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth);

router.get("/latest", getLatestRecoveryContextController);

export default router;
