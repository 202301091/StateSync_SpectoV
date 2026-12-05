"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MailCheck,
  ShieldCheck,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  loginRequest,
  loginWithOtpRequest,
  sendOtpRequest,
  signupRequest,
  verifyOtpRequest,
} from "@/features/auth/auth.api";
import {
  evaluatePasswordStrength,
  loginSchema,
  otpSchema,
  signupSchema,
} from "@/features/auth/auth.schema";
import { getApiErrorMessage } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";

const RESEND_COOLDOWN_SECONDS = 30;

/**
 * Authentication form supporting strong-password validation, 2-step Email OTP
 * verification on signup, and Password or Email OTP modes on login.
 */
export function AuthForm({ mode = "login" }) {
  const isSignup = mode === "signup";
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const fetchCurrentUser = useAuthStore((state) => state.fetchCurrentUser);

  const [serverError, setServerError] = useState("");
  const [loginMethod, setLoginMethod] = useState("password"); // "password" | "otp"
  const [otpStage, setOtpStage] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [pendingValues, setPendingValues] = useState(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [passwordPreview, setPasswordPreview] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  useEffect(() => {
    if (user) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(isSignup ? signupSchema : loginSchema),
    defaultValues: isSignup
      ? { name: "", email: "", password: "", confirmPassword: "" }
      : { email: "", password: "" },
  });

  const strength = evaluatePasswordStrength(passwordPreview);

  async function requestOtpForEmail(email, purpose) {
    setServerError("");
    setIsSendingOtp(true);
    try {
      await sendOtpRequest({ email, purpose });
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setOtpStage(true);
      setOtpInput("");
      return true;
    } catch (error) {
      setServerError(
        getApiErrorMessage(error, "Could not send verification code.")
      );
      return false;
    } finally {
      setIsSendingOtp(false);
    }
  }

  async function onSubmitCredentials(values) {
    setServerError("");

    if (isSignup) {
      setPendingValues(values);
      await requestOtpForEmail(values.email, "signup");
      return;
    }

    try {
      const response = await loginRequest({
        email: values.email,
        password: values.password,
      });
      setUser(response.user);
      router.replace("/dashboard");
    } catch (error) {
      setServerError(
        getApiErrorMessage(
          error,
          "Could not sign in. Please check your credentials."
        )
      );
    }
  }

  async function handleSendLoginOtp(e) {
    e.preventDefault();
    const email = getValues("email")?.trim();
    if (!email || !email.includes("@")) {
      setServerError("Please enter a valid email address first.");
      return;
    }
    setPendingValues({ email });
    await requestOtpForEmail(email, "login");
  }

  async function handleVerifyOtpSubmit(e) {
    e.preventDefault();
    setServerError("");

    const parsedOtp = otpSchema.safeParse(otpInput);
    if (!parsedOtp.success) {
      setServerError(
        parsedOtp.error.issues[0]?.message || "Enter the 6-digit OTP code."
      );
      return;
    }

    setIsVerifyingOtp(true);
    try {
      if (isSignup && pendingValues) {
        const verified = await verifyOtpRequest({
          email: pendingValues.email,
          otp: parsedOtp.data,
          purpose: "signup",
        });

        const signupRes = await signupRequest({
          name: pendingValues.name,
          email: pendingValues.email,
          password: pendingValues.password,
          verificationToken: verified.verificationToken,
        });

        setUser(signupRes.user);
        router.replace("/dashboard");
        return;
      }

      if (!isSignup && pendingValues?.email) {
        const loginRes = await loginWithOtpRequest({
          email: pendingValues.email,
          otp: parsedOtp.data,
          purpose: "login",
        });
        setUser(loginRes.user);
        router.replace("/dashboard");
      }
    } catch (error) {
      setServerError(
        getApiErrorMessage(
          error,
          "OTP verification failed. Please check the code and try again."
        )
      );
    } finally {
      setIsVerifyingOtp(false);
    }
  }

  function handleBackToForm() {
    setOtpStage(false);
    setOtpInput("");
    setServerError("");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
      <Card className="w-full max-w-md border-border bg-card shadow-sm">
        <CardHeader className="space-y-2">
          <BrandLogo href="/" size="sm" />
          <CardTitle className="text-2xl font-semibold">
            {otpStage
              ? "Verify your email"
              : isSignup
              ? "Create your account"
              : "Welcome back"}
          </CardTitle>
          <CardDescription>
            {otpStage
              ? `Enter the 6-digit verification code sent to ${pendingValues?.email}.`
              : isSignup
              ? "Create a strong password and verify your email via OTP."
              : "Sign in to pick up right where you left off."}
          </CardDescription>
        </CardHeader>

        {!isSignup && !otpStage ? (
          <div className="px-6 pb-2">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-muted/50 p-1">
              <button
                type="button"
                onClick={() => {
                  setLoginMethod("password");
                  setServerError("");
                }}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  loginMethod === "password"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMethod("otp");
                  setServerError("");
                }}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                  loginMethod === "otp"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Email OTP
              </button>
            </div>
          </div>
        ) : null}

        {otpStage ? (
          <form onSubmit={handleVerifyOtpSubmit} noValidate>
            <CardContent className="space-y-4">
              {serverError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              ) : null}

              <div className="flex items-start gap-2.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2.5 text-xs text-blue-950 dark:text-blue-100">
                <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>
                  Check your inbox (and Spam folder) at{" "}
                  <strong className="font-semibold">
                    {pendingValues?.email}
                  </strong>{" "}
                  for the 6-digit verification code.
                </span>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="otp-code">6-digit verification code</Label>
                <Input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={otpInput}
                  onChange={(e) =>
                    setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="text-center font-mono text-lg tracking-[0.35em]"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={handleBackToForm}
                  className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
                >
                  <ArrowLeft className="h-3 w-3" />
                  Change email
                </button>

                <button
                  type="button"
                  disabled={resendCooldown > 0 || isSendingOtp}
                  onClick={() =>
                    requestOtpForEmail(
                      pendingValues?.email,
                      isSignup ? "signup" : "login"
                    )
                  }
                  className="font-medium text-foreground hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSendingOtp
                    ? "Sending..."
                    : resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : "Resend OTP"}
                </button>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2">
              <Button
                type="submit"
                className="w-full"
                disabled={isVerifyingOtp}
              >
                {isVerifyingOtp ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isSignup ? "Verifying & creating account..." : "Verifying..."}
                  </>
                ) : (
                  <>
                    <ShieldCheck className="mr-2 h-4 w-4" />
                    {isSignup ? "Verify & Create Account" : "Verify & Sign in"}
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        ) : !isSignup && loginMethod === "otp" ? (
          <form onSubmit={handleSendLoginOtp} noValidate>
            <CardContent className="space-y-4">
              {serverError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="otp-login-email">Email</Label>
                <Input
                  id="otp-login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  {...register("email")}
                />
              </div>
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2">
              <Button
                type="submit"
                className="w-full"
                disabled={isSendingOtp}
              >
                {isSendingOtp ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending OTP...
                  </>
                ) : (
                  <>
                    <KeyRound className="mr-2 h-4 w-4" />
                    Send Login OTP
                  </>
                )}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                Don&apos;t have an account?{" "}
                <Link
                  href="/signup"
                  className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                >
                  Create one
                </Link>
              </p>
            </CardFooter>
          </form>
        ) : (
          <form onSubmit={handleSubmit(onSubmitCredentials)} noValidate>
            <CardContent className="space-y-4">
              {serverError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              ) : null}

              {isSignup ? (
                <div className="space-y-1.5">
                  <Label htmlFor="name">Full name</Label>
                  <Input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Alex Rivera"
                    aria-invalid={Boolean(errors.name)}
                    {...register("name")}
                  />
                  {errors.name ? (
                    <p className="text-xs text-destructive">
                      {errors.name.message}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
                {errors.email ? (
                  <p className="text-xs text-destructive">
                    {errors.email.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      isSignup ? "new-password" : "current-password"
                    }
                    placeholder={
                      isSignup
                        ? "Strong password (8+ chars)"
                        : "Enter your password"
                    }
                    className="pr-10"
                    aria-invalid={Boolean(errors.password)}
                    {...register("password", {
                      onChange: (e) => setPasswordPreview(e.target.value),
                    })}
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password ? (
                  <p className="text-xs text-destructive">
                    {errors.password.message}
                  </p>
                ) : null}

                {isSignup ? (
                  <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">
                        Password strength
                      </span>
                      <span
                        className={`font-semibold ${
                          strength.isStrong
                            ? "text-emerald-600 dark:text-emerald-400"
                            : strength.passedCount >= 4
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-destructive"
                        }`}
                      >
                        {passwordPreview ? strength.label : "Required"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full transition-all duration-200 ${
                          strength.isStrong
                            ? "bg-emerald-500"
                            : strength.passedCount >= 4
                            ? "bg-amber-500"
                            : "bg-destructive"
                        }`}
                        style={{
                          width: `${Math.round(
                            (strength.passedCount / strength.totalCount) * 100
                          )}%`,
                        }}
                      />
                    </div>
                    <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {strength.checks.map((rule) => (
                        <li
                          key={rule.id}
                          className={`flex items-center gap-1.5 text-[11px] ${
                            rule.passed
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-muted-foreground"
                          }`}
                        >
                          {rule.passed ? (
                            <Check className="h-3 w-3 shrink-0" />
                          ) : (
                            <X className="h-3 w-3 shrink-0 opacity-50" />
                          )}
                          <span>{rule.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              {isSignup ? (
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm password</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      className="pr-10"
                      aria-invalid={Boolean(errors.confirmPassword)}
                      {...register("confirmPassword")}
                    />
                    <button
                      type="button"
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                      onClick={() =>
                        setShowConfirmPassword((prev) => !prev)
                      }
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword ? (
                    <p className="text-xs text-destructive">
                      {errors.confirmPassword.message}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2">
              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || isSendingOtp}
              >
                {isSubmitting || isSendingOtp ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isSignup ? "Sending verification OTP..." : "Signing in..."}
                  </>
                ) : isSignup ? (
                  "Continue & Verify Email OTP"
                ) : (
                  "Sign in"
                )}
              </Button>
              <p className="text-center text-sm text-muted-foreground">
                {isSignup
                  ? "Already have an account? "
                  : "Don't have an account? "}
                <Link
                  href={isSignup ? "/login" : "/signup"}
                  className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
                >
                  {isSignup ? "Sign in" : "Create one"}
                </Link>
              </p>
            </CardFooter>
          </form>
        )}
      </Card>
    </main>
  );
}
