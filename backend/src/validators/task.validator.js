import { z } from "zod";

export const uuidSchema = z.string().uuid();

const statusEnum = z.enum(["todo", "in_progress", "completed"]);
const priorityEnum = z.enum(["low", "medium", "high"]);

export const createTaskBodySchema = z.object({
  title: z
    .string({ required_error: "Task title is required." })
    .trim()
    .min(2, "Task title must be at least 2 characters.")
    .max(150, "Task title must be 150 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .default(""),
  status: statusEnum.optional().default("todo"),
  priority: priorityEnum.optional().default("medium"),
});

export const updateTaskBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Task title must be at least 2 characters.")
      .max(150, "Task title must be 150 characters or fewer.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(2000, "Description must be 2000 characters or fewer.")
      .optional(),
    status: statusEnum.optional(),
    priority: priorityEnum.optional(),
    baseVersion: z.number().int().min(0).nullable().optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.status !== undefined ||
      data.priority !== undefined,
    { message: "Provide at least one task field to update." }
  );
