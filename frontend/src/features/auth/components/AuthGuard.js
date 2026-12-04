"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  registerConnectivityHandler,
  registerUnauthorizedHandler,
} from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { resetFeatureStores } from "@/store/sessionReset";
import { useSyncStatusStore } from "@/store/syncStatusStore";

/**
 * Protects client pages by verifying the active session via /api/v1/auth/me,
 * tracks browser/network connectivity, and redirects to /login on 401 expiry.
 */
export function AuthGuard({ children }) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const hasCheckedAuth = useAuthStore((state) => state.hasCheckedAuth);
  const isCheckingAuth = useAuthStore((state) => state.isCheckingAuth);
  const fetchCurrentUser = useAuthStore((state) => state.fetchCurrentUser);
  const clearUser = useAuthStore((state) => state.clearUser);
  const setOnline = useSyncStatusStore((state) => state.setOnline);
  const refreshPendingCounts = useSyncStatusStore(
    (state) => state.refreshPendingCounts
  );

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearUser();
      resetFeatureStores();
    });
    registerConnectivityHandler((online) => {
      setOnline(online);
    });

    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    if (typeof window !== "undefined") {
      setOnline(typeof navigator !== "undefined" ? navigator.onLine !== false : true);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
    }

    return () => {
      registerUnauthorizedHandler(null);
      registerConnectivityHandler(null);
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      }
    };
  }, [clearUser, setOnline]);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  useEffect(() => {
    if (user?.id) {
      refreshPendingCounts(user.id);
    }
  }, [user?.id, refreshPendingCounts]);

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
