"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { ConflictResolutionModal } from "@/features/conflicts/components/ConflictResolutionModal";
import {
  registerConnectivityHandler,
  registerUnauthorizedHandler,
} from "@/lib/api";
import {
  cancelScheduledSyncRetries,
  runSyncEngine,
} from "@/features/sync/syncEngine";
import { useAuthStore } from "@/store/authStore";
import { useConflictStore } from "@/store/conflictStore";
import { resetFeatureStores } from "@/store/sessionReset";
import { useSyncStatusStore } from "@/store/syncStatusStore";

/**
 * Protects client pages by verifying the active session via /api/v1/auth/me,
 * tracks browser/network connectivity, auto-syncs pending offline mutations on
 * reconnect or startup, and redirects to /login on 401 expiry.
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
      const prevOnline = useSyncStatusStore.getState().isOnline;
      setOnline(online);
      if (online && !prevOnline) {
        const activeUserId = useAuthStore.getState().user?.id;
        if (activeUserId) {
          runSyncEngine(activeUserId);
        }
      }
    });

    const handleOnline = () => {
      setOnline(true);
      const activeUserId = useAuthStore.getState().user?.id;
      if (activeUserId) {
        runSyncEngine(activeUserId);
      }
    };
    const handleOffline = () => {
      setOnline(false);
      cancelScheduledSyncRetries();
    };

    if (typeof window !== "undefined") {
      setOnline(typeof navigator !== "undefined" ? navigator.onLine !== false : true);
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
    }

    return () => {
      registerUnauthorizedHandler(null);
      registerConnectivityHandler(null);
      cancelScheduledSyncRetries();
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
    if (!user?.id) return;
    let active = true;
    useConflictStore.getState().loadConflicts(user.id);
    refreshPendingCounts(user.id).then(({ pendingCount, failedCount }) => {
      if (!active) return;
      const isBrowserOnline =
        typeof navigator === "undefined" || navigator.onLine !== false;
      if (isBrowserOnline && pendingCount > failedCount) {
        runSyncEngine(user.id);
      }
    });
    return () => {
      active = false;
    };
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

  return (
    <>
      {children}
      <ConflictResolutionModal />
    </>
  );
}
