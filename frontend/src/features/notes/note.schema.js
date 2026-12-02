import { z } from "zod";

export const noteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Note title cannot be empty.")
    .max(150, "Note title must be 150 characters or fewer."),
  content: z
    .string()
    .max(50000, "Note content must be 50,000 characters or fewer.")
    .optional()
    .default(""),
});

/**
 * Compute live word and character counts for temporary editor metrics.
 */
export function computeTextStats(text = "") {
  const normalized = String(text || "");
  const trimmed = normalized.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  return {
    wordCount,
    charCount: normalized.length,
  };
}
