import { z } from "zod";

export const strongPasswordSchema = z
  .string({ required_error: "Password is required." })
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

const emailSchema = z
  .string({ required_error: "Email is required." })
  .trim()
  .toLowerCase()
  .email("Please provide a valid email address.");

export const signupBodySchema = z.object({
  name: z
    .string({ required_error: "Name is required." })
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name must be 80 characters or fewer."),
  email: emailSchema,
  password: strongPasswordSchema,
  verificationToken: z
    .string({ required_error: "Email OTP verification is required." })
    .trim()
    .min(1, "Email OTP verification is required."),
});

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z
    .string({ required_error: "Password is required." })
    .min(1, "Password is required."),
});

export const sendOtpBodySchema = z.object({
  email: emailSchema,
  purpose: z.enum(["signup", "login"]).optional().default("signup"),
});

export const verifyOtpBodySchema = z.object({
  email: emailSchema,
  otp: z
    .string({ required_error: "OTP code is required." })
    .trim()
    .regex(/^\d{6}$/, "Verification code must be a 6-digit number."),
  purpose: z.enum(["signup", "login"]).optional().default("signup"),
});
