"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckSquare,
  Clock,
  FileText,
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
import { NotesView } from "@/features/notes/components/NotesView";
import { TasksView } from "@/features/tasks/components/TasksView";
import { WorkspaceShell } from "@/features/workspaces/components/WorkspaceShell";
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

  useEffect(() => {
    const queryTab = searchParams.get("tab");
    const resolvedTab =
      queryTab && WORKSPACE_TABS.includes(queryTab) ? queryTab : activeTab;

    if (workspaceId) {
      setWorkspaceNavigation({
        workspaceId,
        currentRoute: `/workspaces/${workspaceId}?tab=${resolvedTab}`,
        activeTab: queryTab && WORKSPACE_TABS.includes(queryTab) ? queryTab : undefined,
      });
    }
  }, [workspaceId, searchParams, activeTab, setWorkspaceNavigation]);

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
      onSelectWorkspace={handleSelectWorkspace}
      onSelectTab={handleSelectTab}
    >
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

          <div className="grid gap-4 sm:grid-cols-2">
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
                  Open Tasks tab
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
                  Open Notes tab
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {activeTab === "tasks" ? (
        <TasksView workspaceId={activeWorkspace.id} />
      ) : null}

      {activeTab === "notes" ? (
        <NotesView workspaceId={activeWorkspace.id} />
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
