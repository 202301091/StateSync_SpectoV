import { z } from "zod";

export const createSnapshotBodySchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Snapshot label cannot be empty.")
    .max(120, "Snapshot label must be 120 characters or fewer.")
    .optional()
    .default("Checkpoint"),
  deviceLabel: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .default("web"),
  snapshotData: z
    .record(z.any())
    .refine((obj) => obj && typeof obj === "object" && !Array.isArray(obj), {
      message: "snapshotData must be a JSON object.",
    }),
});

export const restoreSnapshotBodySchema = z.object({
  confirmOverwriteNewer: z.boolean().optional().default(false),
  deviceLabel: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .default("web"),
});
