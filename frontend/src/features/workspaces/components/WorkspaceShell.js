"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, LogOut, Menu } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConflictNoticeBanner } from "@/features/conflicts/components/ConflictNoticeBanner";
import { OfflineNoticeBanner } from "@/features/offline/components/OfflineNoticeBanner";
import { SyncStatusBadge } from "@/features/offline/components/SyncStatusBadge";
import { WorkspaceSidebar } from "@/features/workspaces/components/WorkspaceSidebar";
import { WorkspaceTabs } from "@/features/workspaces/components/WorkspaceTabs";
import { useAuthStore } from "@/store/authStore";
import { resetFeatureStores } from "@/store/sessionReset";
import { useSnapshotStore } from "@/store/snapshotStore";
import { useWorkspaceUiStore } from "@/store/workspaceUiStore";

/**
 * Responsive app shell for an active workspace (header + collapsible sidebar + tabs).
 */
export function WorkspaceShell({
  workspace,
  workspaces,
  cloudStatus = null,
  onSelectWorkspace,
  onSelectTab,
  children,
}) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const setMobileSidebarOpen = useWorkspaceUiStore(
    (state) => state.setMobileSidebarOpen
  );
  const setScrollPosition = useWorkspaceUiStore(
    (state) => state.setScrollPosition
  );
  const lastRestoredMessage = useSnapshotStore(
    (state) => state.lastRestoredMessage
  );
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let timeoutId = null;
    function handleScroll() {
      if (timeoutId) return;
      timeoutId = setTimeout(() => {
        timeoutId = null;
        setScrollPosition(window.scrollY);
      }, 150);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [setScrollPosition]);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      resetFeatureStores();
      router.replace("/login");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              aria-label="Open workspace navigation"
              onClick={() => setMobileSidebarOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>

            <BrandLogo href="/dashboard" size="sm" showText={false} />

            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <ArrowLeft className="mr-1 h-3.5 w-3.5" />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>

            <span className="text-border">/</span>
            <h1 className="truncate text-sm font-semibold text-foreground">
              {workspace.name}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <SyncStatusBadge cloudVersion={cloudStatus?.version} />
            <div className="hidden text-right text-xs md:block">
              <p className="font-medium text-foreground">{user?.name}</p>
              <p className="text-muted-foreground">{user?.email}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {isLoggingOut ? "Signing out..." : "Logout"}
              </span>
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <WorkspaceSidebar
          workspaces={workspaces}
          activeWorkspaceId={workspace.id}
          onSelectWorkspace={onSelectWorkspace}
          onSelectTab={onSelectTab}
        />

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-5xl space-y-6">
            <OfflineNoticeBanner />
            <ConflictNoticeBanner />
            {lastRestoredMessage ? (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-300"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{lastRestoredMessage}</span>
              </div>
            ) : null}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold tracking-tight">
                  {workspace.name}
                </h2>
                <p className="truncate text-sm text-muted-foreground">
                  {workspace.description || "No description provided."}
                </p>
              </div>
              <WorkspaceTabs onTabChange={onSelectTab} />
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
