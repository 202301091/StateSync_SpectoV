import { z } from "zod";

export const syncOperationSchema = z.object({
  opId: z
    .string({ required_error: "opId is required." })
    .trim()
    .min(1, "opId cannot be empty.")
    .max(120, "opId must be 120 characters or fewer."),
  workspaceId: z.string().uuid("Invalid workspaceId."),
  entityType: z.enum(["task", "note", "context"]),
  entityId: z.string().trim().min(1).max(120).nullable().optional(),
  action: z.enum(["create", "update", "delete", "upsert"]),
  payload: z.record(z.any()).optional().default({}),
  baseVersion: z.number().int().min(0).nullable().optional(),
  force: z.boolean().optional().default(false),
  clientTimestamp: z.string().optional(),
});

export const syncBatchBodySchema = z.object({
  operations: z
    .array(syncOperationSchema)
    .min(1, "Provide at least one sync operation.")
    .max(50, "Maximum 50 operations per sync batch."),
});
