import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata = {
  title: "Sign Up — StateSync",
};

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
