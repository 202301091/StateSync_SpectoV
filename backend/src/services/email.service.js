import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

let cachedTransporter = null;
let testMailInterceptor = null;

/**
 * Register an in-memory email capture handler strictly inside node --test runs
 * so automated tests exercise real OTP generation without hitting Gmail SMTP.
 */
export function registerTestMailInterceptor(fn) {
  if (!process.env.NODE_TEST_CONTEXT) {
    throw new Error("Test mail interceptor can only be used inside node --test.");
  }
  testMailInterceptor = fn;
}

function getTransporter() {
  if (!env.smtpUser || !env.smtpPass) {
    throw new ApiError(
      503,
      "Email service is not configured. Set SMTP_USER and SMTP_PASS (Gmail App Password) in backend/.env."
    );
  }

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }

  return cachedTransporter;
}

/**
 * Send a 6-digit OTP verification email via Gmail / configured SMTP.
 */
export async function sendOtpEmail({ to, otp, purpose = "signup" }) {
  const isLogin = purpose === "login";
  const subject = isLogin
    ? "Your StateSync Sign-In OTP"
    : "Verify your StateSync account";
  const actionText = isLogin
    ? "sign in to your StateSync account"
    : "verify your email and finish creating your StateSync account";

  const mailOptions = {
    from: env.smtpFrom || `"StateSync" <${env.smtpUser}>`,
    to,
    subject,
    text: `Your StateSync verification code is: ${otp}\n\nUse this 6-digit code to ${actionText}. It expires in 10 minutes.\n\nIf you did not request this, you can safely ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="margin: 0 0 12px; color: #111827;">StateSync Verification</h2>
        <p style="margin: 0 0 16px; color: #374151; font-size: 14px;">
          Use this 6-digit code to ${actionText}:
        </p>
        <div style="margin: 20px 0; padding: 14px; background: #f3f4f6; border-radius: 8px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #111827;">
          ${otp}
        </div>
        <p style="margin: 0; color: #6b7280; font-size: 12px;">
          This code expires in 10 minutes. Never share it with anyone.
        </p>
      </div>
    `,
  };

  if (process.env.NODE_TEST_CONTEXT && testMailInterceptor) {
    await testMailInterceptor({ ...mailOptions, otp, purpose });
    return;
  }

  try {
    const transporter = getTransporter();
    await transporter.sendMail(mailOptions);
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(
      502,
      "Could not send verification email via Gmail SMTP. Check SMTP_USER and SMTP_PASS (Google App Password)."
    );
  }
}
