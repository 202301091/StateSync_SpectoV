import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const createNoteBodySchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Note title cannot be empty.")
    .max(150, "Note title must be 150 characters or fewer.")
    .optional()
    .default("Untitled Note"),
  content: z
    .string()
    .max(50000, "Note content must be 50,000 characters or fewer.")
    .optional()
    .default(""),
});

export const updateNoteBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Note title cannot be empty.")
      .max(150, "Note title must be 150 characters or fewer.")
      .optional(),
    content: z
      .string()
      .max(50000, "Note content must be 50,000 characters or fewer.")
      .optional(),
    baseVersion: z.number().int().min(0).nullable().optional(),
  })
  .refine(
    (data) => data.title !== undefined || data.content !== undefined,
    { message: "Provide a title or content to update." }
  );
