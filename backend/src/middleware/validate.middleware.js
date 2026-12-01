import { ApiError } from "../utils/ApiError.js";

/**
 * Validate req.body against a Zod schema and replace req.body with parsed data.
 */
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      return next(
        new ApiError(400, details[0]?.message || "Invalid request payload.", details)
      );
    }

    req.body = result.data;
    return next();
  };
}
