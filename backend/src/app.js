import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import recoveryRoutes from "./routes/recovery.routes.js";
import workspaceRoutes from "./routes/workspace.routes.js";
import syncRoutes from "./routes/sync.routes.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.frontendUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use("/api/v1/health", healthRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/recovery", recoveryRoutes);
app.use("/api/v1/workspaces", workspaceRoutes);
app.use("/api/v1/sync", syncRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
