"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  FolderKanban,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { ConflictNoticeBanner } from "@/features/conflicts/components/ConflictNoticeBanner";
import { OfflineNoticeBanner } from "@/features/offline/components/OfflineNoticeBanner";
import { SyncStatusBadge } from "@/features/offline/components/SyncStatusBadge";
import { RecoveryBanner } from "@/features/recovery/components/RecoveryBanner";
import {
  clearRecoverableContext,
  findLatestRecoverableSession,
  restoreWorkspaceContext,
  verifyWorkspaceAccess,
} from "@/features/recovery/recoveryService";
import { DeleteWorkspaceDialog } from "@/features/workspaces/components/DeleteWorkspaceDialog";
import { WorkspaceCard } from "@/features/workspaces/components/WorkspaceCard";
import { WorkspaceFormDialog } from "@/features/workspaces/components/WorkspaceFormDialog";
import { useAuthStore } from "@/store/authStore";
import { resetFeatureStores } from "@/store/sessionReset";
import { useWorkspaceStore } from "@/store/workspaceStore";

function DashboardContent() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const isLoading = useWorkspaceStore((state) => state.isLoading);
  const error = useWorkspaceStore((state) => state.error);
  const fetchWorkspaces = useWorkspaceStore((state) => state.fetchWorkspaces);
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);
  const updateWorkspace = useWorkspaceStore((state) => state.updateWorkspace);
  const deleteWorkspace = useWorkspaceStore((state) => state.deleteWorkspace);
  const openWorkspace = useWorkspaceStore((state) => state.openWorkspace);

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingWorkspace, setEditingWorkspace] = useState(null);
  const [deletingWorkspace, setDeletingWorkspace] = useState(null);
  const [openingId, setOpeningId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [recoverySession, setRecoverySession] = useState(null);
  const [isResuming, setIsResuming] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");

  useEffect(() => {
    fetchWorkspaces();
  }, [fetchWorkspaces]);

  useEffect(() => {
    if (!user?.id) return;
    findLatestRecoverableSession(user.id).then((session) => {
      if (session) {
        setRecoverySession(session);
      }
    });
  }, [user?.id]);

  const recentWorkspaces = useMemo(() => {
    return workspaces
      .filter((ws) => Boolean(ws.lastOpenedAt))
      .sort((a, b) => new Date(b.lastOpenedAt) - new Date(a.lastOpenedAt))
      .slice(0, 3);
  }, [workspaces]);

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

  function handleOpenCreate() {
    setEditingWorkspace(null);
    setFormOpen(true);
  }

  function handleOpenEdit(workspace) {
    setEditingWorkspace(workspace);
    setFormOpen(true);
  }

  async function handleSubmitWorkspace(values) {
    if (editingWorkspace) {
      await updateWorkspace(editingWorkspace.id, values);
    } else {
      await createWorkspace(values);
    }
  }

  async function handleOpenWorkspace(workspace) {
    setActionError("");
    setOpeningId(workspace.id);
    try {
      await openWorkspace(workspace.id);
      router.push(`/workspaces/${workspace.id}`);
    } catch {
      setActionError(`Could not open "${workspace.name}". Please try again.`);
    } finally {
      setOpeningId(null);
    }
  }

  async function handleResumeSession() {
    if (!user?.id || !recoverySession) return;
    setRecoveryError("");
    setIsResuming(true);
    try {
      const check = await verifyWorkspaceAccess(
        user.id,
        recoverySession.workspaceId
      );
      if (!check.allowed) {
        await clearRecoverableContext(user.id, recoverySession.workspaceId);
        setRecoveryError(check.reason);
        setIsResuming(false);
        return;
      }

      await restoreWorkspaceContext(user.id, recoverySession.context);
      if (typeof window !== "undefined") {
        sessionStorage.setItem(
          "statesync_resumed_ws",
          recoverySession.workspaceId
        );
      }
      router.push(
        recoverySession.context.navigation?.currentRoute ||
          `/workspaces/${recoverySession.workspaceId}`
      );
    } finally {
      setIsResuming(false);
    }
  }

  async function handleStartFreshSession() {
    if (user?.id && recoverySession) {
      await clearRecoverableContext(user.id, recoverySession.workspaceId);
    }
    setRecoverySession(null);
    setRecoveryError("");
  }

  return (
    <div className="min-h-screen bg-muted/20">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <BrandLogo href="/dashboard" size="sm" />
            <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              Dashboard
            </span>
          </div>

          <div className="flex items-center gap-4">
            <SyncStatusBadge />
            <div className="hidden text-right text-xs sm:block">
              <p className="font-medium text-foreground">{user?.name}</p>
              <p className="text-muted-foreground">{user?.email}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" />
              {isLoggingOut ? "Signing out..." : "Logout"}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <OfflineNoticeBanner />
        <ConflictNoticeBanner />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Your Workspaces
            </h1>
            <p className="text-sm text-muted-foreground">
              Pick up where you left off or start a new project workspace.
            </p>
          </div>

          <Button onClick={handleOpenCreate}>
            <Plus className="mr-1.5 h-4 w-4" />
            New Workspace
          </Button>
        </div>

        {recoverySession ? (
          <RecoveryBanner
            workspaceName={recoverySession.workspaceName}
            context={recoverySession.context}
            unsavedDraftCount={recoverySession.unsavedDraftCount}
            updatedAt={recoverySession.updatedAt}
            isResuming={isResuming}
            error={recoveryError}
            onResume={handleResumeSession}
            onStartFresh={handleStartFreshSession}
          />
        ) : null}

        {error || actionError ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error || actionError}</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchWorkspaces}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        ) : null}

        {isLoading && workspaces.length === 0 ? (
          <div className="flex min-h-56 items-center justify-center rounded-xl border border-dashed border-border bg-card">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading workspaces...</span>
            </div>
          </div>
        ) : workspaces.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
            <div className="mb-3 rounded-full bg-muted p-3 text-muted-foreground">
              <FolderKanban className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold">No workspaces yet</h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Create your first workspace to organize tasks, drafts, and
              session recovery context.
            </p>
            <Button className="mt-5" onClick={handleOpenCreate}>
              <Plus className="mr-1.5 h-4 w-4" />
              Create first workspace
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            {recentWorkspaces.length > 0 ? (
              <section className="space-y-3">
                <h2 className="text-sm font-medium text-muted-foreground">
                  Recently Opened
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {recentWorkspaces.map((workspace) => (
                    <WorkspaceCard
                      key={`recent-${workspace.id}`}
                      workspace={workspace}
                      onOpen={handleOpenWorkspace}
                      onEdit={handleOpenEdit}
                      onDelete={setDeletingWorkspace}
                      isOpening={openingId === workspace.id}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            <section className="space-y-3">
              <h2 className="text-sm font-medium text-muted-foreground">
                All Workspaces ({workspaces.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {workspaces.map((workspace) => (
                  <WorkspaceCard
                    key={workspace.id}
                    workspace={workspace}
                    onOpen={handleOpenWorkspace}
                    onEdit={handleOpenEdit}
                    onDelete={setDeletingWorkspace}
                    isOpening={openingId === workspace.id}
                  />
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      <WorkspaceFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        initialWorkspace={editingWorkspace}
        onSubmitWorkspace={handleSubmitWorkspace}
      />

      <DeleteWorkspaceDialog
        open={Boolean(deletingWorkspace)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDeletingWorkspace(null);
        }}
        workspace={deletingWorkspace}
        onConfirmDelete={deleteWorkspace}
      />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
