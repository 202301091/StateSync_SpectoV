import { z } from "zod";

export const upsertContextBodySchema = z.object({
  contextData: z
    .record(z.any())
    .refine(
      (obj) => obj && typeof obj === "object" && !Array.isArray(obj),
      { message: "contextData must be a JSON object." }
    ),
  deviceLabel: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .default("web"),
  baseVersion: z.number().int().min(0).nullable().optional(),
});
