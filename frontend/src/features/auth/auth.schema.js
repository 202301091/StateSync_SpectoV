import { z } from "zod";

export const PASSWORD_REQUIREMENTS = [
  {
    id: "length",
    label: "At least 8 characters",
    test: (value) => value.length >= 8,
  },
  {
    id: "uppercase",
    label: "1 uppercase letter (A-Z)",
    test: (value) => /[A-Z]/.test(value),
  },
  {
    id: "lowercase",
    label: "1 lowercase letter (a-z)",
    test: (value) => /[a-z]/.test(value),
  },
  {
    id: "number",
    label: "1 number (0-9)",
    test: (value) => /[0-9]/.test(value),
  },
  {
    id: "special",
    label: "1 special character (!@#$...)",
    test: (value) => /[^A-Za-z0-9\s]/.test(value),
  },
  {
    id: "noSpaces",
    label: "No spaces",
    test: (value) => value.length > 0 && !/\s/.test(value),
  },
];

export function evaluatePasswordStrength(password = "") {
  const checks = PASSWORD_REQUIREMENTS.map((rule) => ({
    id: rule.id,
    label: rule.label,
    passed: rule.test(password),
  }));
  const passedCount = checks.filter((c) => c.passed).length;

  let label = "Weak";
  if (passedCount === checks.length) {
    label = password.length >= 12 ? "Very strong" : "Strong";
  } else if (passedCount >= 4) {
    label = "Fair";
  }

  return {
    checks,
    passedCount,
    totalCount: checks.length,
    isStrong: passedCount === checks.length,
    label,
  };
}

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be 128 characters or fewer.")
  .refine((val) => !/\s/.test(val), "Password cannot contain spaces.")
  .refine(
    (val) => /[A-Z]/.test(val),
    "Password must include at least 1 uppercase letter."
  )
  .refine(
    (val) => /[a-z]/.test(val),
    "Password must include at least 1 lowercase letter."
  )
  .refine(
    (val) => /[0-9]/.test(val),
    "Password must include at least 1 number."
  )
  .refine(
    (val) => /[^A-Za-z0-9\s]/.test(val),
    "Password must include at least 1 special character."
  );

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const signupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(80, "Name must be 80 characters or fewer."),
    email: z.string().trim().email("Please enter a valid email address."),
    password: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Please enter the 6-digit verification code.");
