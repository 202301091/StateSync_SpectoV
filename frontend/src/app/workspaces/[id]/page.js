"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckSquare,
  Clock,
  FileText,
  History,
  Layers,
  Loader2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { saveWorkspaceCloudContextRequest } from "@/features/cloud/cloudContext.api";
import { saveWorkspaceContextLocally } from "@/features/localPersistence/localRepository";
import {
  enqueuePendingOperation,
  isNavigatorOffline,
  isNetworkFailure,
} from "@/features/offline/offlineQueue";
import { NotesView } from "@/features/notes/components/NotesView";
import { RecoveryBanner } from "@/features/recovery/components/RecoveryBanner";
import { SnapshotsView } from "@/features/snapshots/components/SnapshotsView";
import {
  clearRecoverableContext,
  findWorkspaceRecoverableContext,
  restoreWorkspaceContext,
  verifyWorkspaceAccess,
} from "@/features/recovery/recoveryService";
import { TasksView } from "@/features/tasks/components/TasksView";
import { WorkflowBuilderView } from "@/features/workflow/components/WorkflowBuilderView";
import { WorkspaceShell } from "@/features/workspaces/components/WorkspaceShell";
import { buildWorkspaceContext } from "@/features/workspaces/workspaceContext";
import { useAuthStore } from "@/store/authStore";
import { makeConflictId, useConflictStore } from "@/store/conflictStore";
import { useSyncStatusStore } from "@/store/syncStatusStore";
import { getLocalDb } from "@/lib/localDb";
import { useNoteStore } from "@/store/noteStore";
import { useTaskFilterStore } from "@/store/taskFilterStore";
import { useTaskStore } from "@/store/taskStore";
import { useWorkflowStore } from "@/store/workflowStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import {
  useWorkspaceUiStore,
  WORKSPACE_TABS,
} from "@/store/workspaceUiStore";

function formatDateTime(isoString) {
  if (!isoString) return "Not yet";
  return new Date(isoString).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function WorkspaceDetailContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const workspaceId = params?.id;

  const user = useAuthStore((state) => state.user);
  const activeWorkspace = useWorkspaceStore((state) => state.activeWorkspace);
  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const isLoading = useWorkspaceStore((state) => state.isLoading);
  const error = useWorkspaceStore((state) => state.error);
  const fetchWorkspaceById = useWorkspaceStore(
    (state) => state.fetchWorkspaceById
  );
  const fetchWorkspaces = useWorkspaceStore((state) => state.fetchWorkspaces);
  const openWorkspace = useWorkspaceStore((state) => state.openWorkspace);

  const activeTab = useWorkspaceUiStore((state) => state.activeTab);
  const setActiveTab = useWorkspaceUiStore((state) => state.setActiveTab);
  const setWorkspaceNavigation = useWorkspaceUiStore(
    (state) => state.setWorkspaceNavigation
  );

  const [pendingContext, setPendingContext] = useState(null);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [isResuming, setIsResuming] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [cloudStatus, setCloudStatus] = useState({
    status: "idle",
    version: null,
  });
  const lastCloudDigestRef = useRef("");
  const cloudVersionRef = useRef(null);

  useEffect(() => {
    if (workspaceId) {
      fetchWorkspaceById(workspaceId);
    }
  }, [workspaceId, fetchWorkspaceById]);

  useEffect(() => {
    if (workspaces.length === 0) {
      fetchWorkspaces();
    }
  }, [workspaces.length, fetchWorkspaces]);

  // Detect interrupted workspace state BEFORE auto-capture overwrites IndexedDB.
  useEffect(() => {
    let cancelled = false;
    async function checkSavedContext() {
      if (!user?.id || !workspaceId) return;

      const justResumed =
        typeof window !== "undefined" &&
        sessionStorage.getItem("statesync_resumed_ws") === workspaceId;

      if (justResumed) {
        sessionStorage.removeItem("statesync_resumed_ws");
        if (!cancelled) {
          setPendingContext(null);
          setRecoveryReady(true);
        }
        return;
      }

      const saved = await findWorkspaceRecoverableContext(user.id, workspaceId);
      if (!cancelled) {
        setPendingContext(saved);
        setRecoveryReady(!saved);
      }
    }

    checkSavedContext();
    return () => {
      cancelled = true;
    };
  }, [user?.id, workspaceId]);

  useEffect(() => {
    const queryTab = searchParams.get("tab");
    const resolvedTab =
      queryTab && WORKSPACE_TABS.includes(queryTab) ? queryTab : activeTab;

    if (workspaceId) {
      setWorkspaceNavigation({
        workspaceId,
        currentRoute: `/workspaces/${workspaceId}?tab=${resolvedTab}`,
        activeTab:
          queryTab && WORKSPACE_TABS.includes(queryTab) ? queryTab : undefined,
      });
    }
  }, [workspaceId, searchParams, activeTab, setWorkspaceNavigation]);

  useEffect(() => {
    if (
      !recoveryReady ||
      !user?.id ||
      !workspaceId ||
      activeWorkspace?.id !== workspaceId
    ) {
      return undefined;
    }

    let localTimerId = null;
    let cloudTimerId = null;

    const scheduleContextPersist = () => {
      if (localTimerId) clearTimeout(localTimerId);
      localTimerId = setTimeout(() => {
        const snapshot = buildWorkspaceContext(workspaceId);
        saveWorkspaceContextLocally(user.id, snapshot);

        if (cloudTimerId) clearTimeout(cloudTimerId);
        cloudTimerId = setTimeout(async () => {
          const digest = JSON.stringify({ ...snapshot, savedAt: undefined });
          if (digest === lastCloudDigestRef.current) {
            return;
          }

          if (isNavigatorOffline()) {
            await enqueuePendingOperation({
              userId: user.id,
              workspaceId,
              entityType: "context",
              entityId: workspaceId,
              action: "upsert",
              payload: { contextData: snapshot },
              baseVersion: null,
            });
            lastCloudDigestRef.current = digest;
            setCloudStatus((prev) => ({ ...prev, status: "queued" }));
            return;
          }

          setCloudStatus((prev) => ({ ...prev, status: "saving" }));
          try {
            const res = await saveWorkspaceCloudContextRequest(
              workspaceId,
              snapshot,
              "web"
            );
            lastCloudDigestRef.current = digest;
            const nextVersion = res?.cloudContext?.version || null;
            cloudVersionRef.current = nextVersion;
            setCloudStatus({
              status: "saved",
              version: nextVersion,
            });
            const db = getLocalDb();
            const ctxConflictId = makeConflictId(
              user.id,
              "context",
              workspaceId
            );
            if (
              db &&
              useConflictStore
                .getState()
                .conflicts.some((c) => c.id === ctxConflictId)
            ) {
              await db.conflicts.delete(ctxConflictId);
              await useConflictStore.getState().loadConflicts(user.id);
              await useSyncStatusStore.getState().refreshPendingCounts(user.id);
            }
          } catch (err) {
            if (isNetworkFailure(err)) {
              await enqueuePendingOperation({
                userId: user.id,
                workspaceId,
                entityType: "context",
                entityId: workspaceId,
                action: "upsert",
                payload: { contextData: snapshot },
                baseVersion: null,
              });
              lastCloudDigestRef.current = digest;
              setCloudStatus((prev) => ({ ...prev, status: "queued" }));
              return;
            }
            setCloudStatus((prev) => ({ ...prev, status: "error" }));
          }
        }, 1200);
      }, 250);
    };

    scheduleContextPersist();

    const unsubs = [
      useWorkspaceUiStore.subscribe(scheduleContextPersist),
      useTaskStore.subscribe(scheduleContextPersist),
      useNoteStore.subscribe(scheduleContextPersist),
      useTaskFilterStore.subscribe(scheduleContextPersist),
      useWorkflowStore.subscribe(scheduleContextPersist),
    ];

    return () => {
      if (localTimerId) clearTimeout(localTimerId);
      if (cloudTimerId) clearTimeout(cloudTimerId);
      unsubs.forEach((unsub) => unsub());
    };
  }, [recoveryReady, user?.id, workspaceId, activeWorkspace?.id]);

  function handleSelectTab(nextTab) {
    setActiveTab(nextTab);
    if (workspaceId) {
      const nextRoute = `/workspaces/${workspaceId}?tab=${nextTab}`;
      setWorkspaceNavigation({
        workspaceId,
        currentRoute: nextRoute,
        activeTab: nextTab,
      });
      router.replace(nextRoute, {
        scroll: false,
      });
    }
  }

  async function handleSelectWorkspace(nextWorkspaceId) {
    try {
      await openWorkspace(nextWorkspaceId);
    } finally {
      router.push(`/workspaces/${nextWorkspaceId}?tab=${activeTab}`);
    }
  }

  async function handleResumeContext() {
    if (!user?.id || !pendingContext) return;
    setRecoveryError("");
    setIsResuming(true);
    try {
      const check = await verifyWorkspaceAccess(user.id, workspaceId);
      if (!check.allowed) {
        await clearRecoverableContext(user.id, workspaceId);
        setRecoveryError(check.reason);
        setPendingContext(null);
        setRecoveryReady(true);
        return;
      }

      await restoreWorkspaceContext(user.id, pendingContext);
      const targetRoute =
        pendingContext.navigation?.currentRoute ||
        `/workspaces/${workspaceId}`;
      setPendingContext(null);
      setRecoveryReady(true);
      router.replace(targetRoute, { scroll: false });
    } finally {
      setIsResuming(false);
    }
  }

  async function handleStartFreshContext() {
    if (user?.id && workspaceId) {
      await clearRecoverableContext(user.id, workspaceId);
    }
    setPendingContext(null);
    setRecoveryError("");
    setRecoveryReady(true);
  }

  if (isLoading && activeWorkspace?.id !== workspaceId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Opening workspace...</span>
        </div>
      </div>
    );
  }

  if (error || !activeWorkspace) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-muted/20 px-6">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <CardTitle>Workspace unavailable</CardTitle>
            </div>
            <CardDescription>
              {error || "This workspace could not be found or you do not have access."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "outline" })}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back to Dashboard
            </Link>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <WorkspaceShell
      workspace={activeWorkspace}
      workspaces={workspaces}
      cloudStatus={cloudStatus}
      onSelectWorkspace={handleSelectWorkspace}
      onSelectTab={handleSelectTab}
    >
      {pendingContext ? (
        <RecoveryBanner
          workspaceName={activeWorkspace.name}
          context={pendingContext}
          unsavedDraftCount={
            (pendingContext.drafts?.noteDrafts?.length || 0) +
            (pendingContext.taskContext?.unsavedTaskDraft ? 1 : 0)
          }
          updatedAt={pendingContext.savedAt}
          isResuming={isResuming}
          error={recoveryError}
          onResume={handleResumeContext}
          onStartFresh={handleStartFreshContext}
        />
      ) : null}

      {activeTab === "overview" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  Last Opened
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm font-medium">
                {formatDateTime(activeWorkspace.lastOpenedAt)}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  Created
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm font-medium">
                {formatDateTime(activeWorkspace.createdAt)}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckSquare className="h-4 w-4" />
                  Tasks &amp; Kanban
                </CardTitle>
                <CardDescription>
                  Organize work across To Do, In Progress, and Completed.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectTab("tasks")}
                >
                  Open Tasks
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="h-4 w-4" />
                  Notes &amp; Drafts
                </CardTitle>
                <CardDescription>
                  Capture workspace notes and unfinished drafts with autosave.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectTab("notes")}
                >
                  Open Notes
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Layers className="h-4 w-4" />
                  Dashboard Builder
                </CardTitle>
                <CardDescription>
                  Multi-step widget &amp; metrics workflow with stage recovery.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectTab("builder")}
                >
                  Open Builder
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4" />
                Snapshots &amp; Cross-Device Checkpoints
              </CardTitle>
              <CardDescription>
                Save immutable workspace checkpoints and restore context safely
                across devices.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSelectTab("snapshots")}
              >
                Open Snapshots
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "tasks" ? (
        <TasksView workspaceId={activeWorkspace.id} />
      ) : null}

      {activeTab === "notes" ? (
        <NotesView workspaceId={activeWorkspace.id} />
      ) : null}

      {activeTab === "builder" ? (
        <WorkflowBuilderView workspaceId={activeWorkspace.id} />
      ) : null}

      {activeTab === "snapshots" ? (
        <SnapshotsView
          workspaceId={activeWorkspace.id}
          onAfterRestore={(result) => {
            const restoredRoute =
              result?.cloudContext?.contextData?.navigation?.currentRoute;
            if (restoredRoute) {
              router.replace(restoredRoute, { scroll: false });
            }
          }}
        />
      ) : null}
    </WorkspaceShell>
  );
}

export default function WorkspacePage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
            <div className="flex items-center gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading workspace...</span>
            </div>
          </div>
        }
      >
        <WorkspaceDetailContent />
      </Suspense>
    </AuthGuard>
  );
}
