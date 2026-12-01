"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AuthGuard } from "@/features/auth/components/AuthGuard";
import { useWorkspaceStore } from "@/store/workspaceStore";

function WorkspaceDetailContent() {
  const params = useParams();
  const workspaceId = params?.id;
  const activeWorkspace = useWorkspaceStore((state) => state.activeWorkspace);
  const isLoading = useWorkspaceStore((state) => state.isLoading);
  const error = useWorkspaceStore((state) => state.error);
  const fetchWorkspaceById = useWorkspaceStore(
    (state) => state.fetchWorkspaceById
  );

  useEffect(() => {
    if (workspaceId) {
      fetchWorkspaceById(workspaceId);
    }
  }, [workspaceId, fetchWorkspaceById]);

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
    <div className="min-h-screen bg-muted/20">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <BrandLogo href="/dashboard" size="sm" showText={false} />
            <Link
              href="/dashboard"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Dashboard
            </Link>
            <span className="text-border">/</span>
            <h1 className="text-sm font-semibold">{activeWorkspace.name}</h1>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Card>
          <CardHeader>
            <CardTitle>{activeWorkspace.name}</CardTitle>
            <CardDescription>
              {activeWorkspace.description || "No description provided."}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Workspace is open and persisted in PostgreSQL. Sidebar, tabs, tasks,
            and context tracking will attach here next.
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <AuthGuard>
      <WorkspaceDetailContent />
    </AuthGuard>
  );
}
