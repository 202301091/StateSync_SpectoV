import { z } from "zod";

export const workspaceIdParamSchema = z.string().uuid("Invalid workspace ID.");

export const createWorkspaceBodySchema = z.object({
  name: z
    .string({ required_error: "Workspace name is required." })
    .trim()
    .min(2, "Workspace name must be at least 2 characters.")
    .max(100, "Workspace name must be 100 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .optional()
    .default(""),
});

export const updateWorkspaceBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Workspace name must be at least 2 characters.")
      .max(100, "Workspace name must be 100 characters or fewer.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(500, "Description must be 500 characters or fewer.")
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.description !== undefined, {
    message: "Provide at least a name or description to update.",
  });
