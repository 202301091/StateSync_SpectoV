import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata = {
  title: "Sign In — StateSync",
};

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
