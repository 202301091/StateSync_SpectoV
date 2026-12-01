"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuthStore } from "@/store/authStore";

/**
 * Protects client pages by verifying the active session via /api/auth/me.
 * Redirects unauthenticated users to /login.
 */
export function AuthGuard({ children }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const hasCheckedAuth = useAuthStore((state) => state.hasCheckedAuth);
  const isCheckingAuth = useAuthStore((state) => state.isCheckingAuth);
  const fetchCurrentUser = useAuthStore((state) => state.fetchCurrentUser);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  useEffect(() => {
    if (hasCheckedAuth && !isCheckingAuth && !user) {
      router.replace("/login");
    }
  }, [hasCheckedAuth, isCheckingAuth, user, router]);

  if (!hasCheckedAuth || isCheckingAuth || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Verifying your session...</span>
        </div>
      </div>
    );
  }

  return children;
}
