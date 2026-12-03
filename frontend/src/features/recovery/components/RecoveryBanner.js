"use client";

import { AlertCircle, History, Loader2, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

const TAB_LABELS = {
  overview: "Overview",
  tasks: "Tasks & Kanban",
  notes: "Notes & Drafts",
  builder: "Dashboard Builder",
};

/**
 * Reusable recovery prompt shown when interrupted workspace context is detected.
 */
export function RecoveryBanner({
  workspaceName,
  context,
  unsavedDraftCount = 0,
  updatedAt,
  isResuming = false,
  error = "",
  onResume,
  onStartFresh,
}) {
  if (!context) return null;

  const activeTab = context.navigation?.activeTab || "overview";
  const workflowStep = context.workflow?.currentStep || 1;
  const hasWorkflowProgress =
    activeTab === "builder" ||
    workflowStep > 1 ||
    (context.workflow?.components?.length || 0) > 0;

  return (
    <section
      aria-label="Session recovery prompt"
      className="rounded-xl border border-primary/30 bg-primary/5 p-4 shadow-xs"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">
              Welcome back! You have unfinished work.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {workspaceName ? (
              <span>
                Workspace:{" "}
                <strong className="text-foreground">{workspaceName}</strong>
              </span>
            ) : null}
            <span>
              Section:{" "}
              <strong className="text-foreground">
                {TAB_LABELS[activeTab] || activeTab}
              </strong>
            </span>
            {hasWorkflowProgress ? (
              <span>
                Workflow:{" "}
                <strong className="text-foreground">
                  Step {workflowStep} of 5
                </strong>
              </span>
            ) : null}
            {context.selection?.selectedTaskId ? (
              <span>Task panel was open</span>
            ) : null}
            {context.workflow?.selectedComponentId ? (
              <span>Widget selected</span>
            ) : null}
            {unsavedDraftCount > 0 ? (
              <span className="font-medium text-amber-700 dark:text-amber-300">
                {unsavedDraftCount}{" "}
                {unsavedDraftCount === 1 ? "unsaved draft" : "unsaved drafts"}
              </span>
            ) : null}
            {updatedAt ? (
              <span>
                Captured {new Date(updatedAt).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            ) : null}
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-2 flex items-center gap-1.5 text-xs text-destructive"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onStartFresh}
            disabled={isResuming}
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Start Fresh
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onResume}
            disabled={isResuming}
          >
            {isResuming ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Resuming...
              </>
            ) : (
              <>
                <Play className="mr-1.5 h-3.5 w-3.5" />
                Resume Work
              </>
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}
