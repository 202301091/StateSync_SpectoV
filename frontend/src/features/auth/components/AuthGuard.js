"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { registerUnauthorizedHandler } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { resetFeatureStores } from "@/store/sessionReset";

/**
 * Protects client pages by verifying the active session via /api/v1/auth/me.
 * Also clears client state and redirects to /login if a protected request returns 401.
 */
export function AuthGuard({ children }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const hasCheckedAuth = useAuthStore((state) => state.hasCheckedAuth);
  const isCheckingAuth = useAuthStore((state) => state.isCheckingAuth);
  const fetchCurrentUser = useAuthStore((state) => state.fetchCurrentUser);
  const clearUser = useAuthStore((state) => state.clearUser);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearUser();
      resetFeatureStores();
    });

    return () => registerUnauthorizedHandler(null);
  }, [clearUser]);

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
