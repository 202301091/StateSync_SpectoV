"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  Cloud,
  GitCompare,
  GitMerge,
  HardDrive,
  Loader2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConflictStore } from "@/store/conflictStore";

function formatTimestamp(iso) {
  if (!iso) return "Unknown time";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function summarizeContextData(data = {}) {
  const ctx = data.contextData || data || {};
  return {
    activeTab: ctx.navigation?.activeTab || "overview",
    workflowStep: ctx.workflow?.currentStep
      ? `Step ${ctx.workflow.currentStep} (${ctx.workflow.dashboardTitle || "Untitled"})`
      : "Not started",
    activeNoteId: ctx.navigation?.activeNoteId || "None",
    selectedTaskId: ctx.navigation?.selectedTaskId || "None",
  };
}

function ConflictDetailPanel({ conflict, isResolving, resolveError, onResolve }) {
  const local = conflict.localData || {};
  const server = conflict.serverData || {};
  const isNote = conflict.entityType === "note";
  const isTask = conflict.entityType === "task";
  const isContext = conflict.entityType === "context";

  const [mergeMode, setMergeMode] = useState(false);
  const [mergeTitle, setMergeTitle] = useState(
    () => local.title || server.title || ""
  );
  const [mergeDescription, setMergeDescription] = useState(
    () => local.description ?? server.description ?? ""
  );
  const [mergeStatus, setMergeStatus] = useState(
    () => local.status || server.status || "todo"
  );
  const [mergePriority, setMergePriority] = useState(
    () => local.priority || server.priority || "medium"
  );
  const [mergeContent, setMergeContent] = useState(() => {
    const localText = local.content || "";
    const serverText = server.content || "";
    if (!serverText || localText === serverText) return localText;
    if (!localText) return serverText;
    return `${localText}\n\n--- Cloud Version (v${conflict.serverVersion}) ---\n${serverText}`;
  });

  function handleSaveMerge() {
    if (isTask) {
      onResolve(conflict.id, "merge", {
        title: mergeTitle.trim() || server.title,
        description: mergeDescription,
        status: mergeStatus,
        priority: mergePriority,
      });
      return;
    }

    if (isNote) {
      onResolve(conflict.id, "merge", {
        title: mergeTitle.trim() || server.title || "Untitled Note",
        content: mergeContent,
      });
    }
  }

  const localCtx = isContext ? summarizeContextData(local) : null;
  const serverCtx = isContext ? summarizeContextData(server) : null;

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        <p className="font-medium text-foreground">{conflict.message}</p>
        <p className="mt-1">
          Entity:{" "}
          <span className="font-semibold uppercase">{conflict.entityType}</span>{" "}
          · Detected {formatTimestamp(conflict.createdAt)}
        </p>
      </div>

      {resolveError ? (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{resolveError}</span>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {/* Local version */}
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          <div className="mb-3 flex items-center justify-between border-b border-amber-500/20 pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
              <HardDrive className="h-3.5 w-3.5" />
              Your Local Version
            </span>
            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              Base v{conflict.localVersion ?? 1}
            </span>
          </div>

          {isTask ? (
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="text-muted-foreground">Title</dt>
                <dd className="font-medium text-foreground">
                  {local.title || "—"}
                </dd>
              </div>
              <div className="flex gap-4">
                <div>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="font-medium text-foreground">
                    {local.status || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Priority</dt>
                  <dd className="font-medium text-foreground">
                    {local.priority || "—"}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-muted-foreground">Description</dt>
                <dd className="whitespace-pre-wrap text-foreground">
                  {local.description || "No description"}
                </dd>
              </div>
            </dl>
          ) : null}

          {isNote ? (
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-muted-foreground">Title: </span>
                <span className="font-medium text-foreground">
                  {local.title || "Untitled Note"}
                </span>
              </div>
              <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-border/60 bg-background p-2.5 font-sans text-xs text-foreground">
                {local.content || "(Empty note)"}
              </pre>
            </div>
          ) : null}

          {isContext && localCtx ? (
            <dl className="space-y-1.5 text-xs">
              <div>
                <dt className="text-muted-foreground">Active Tab</dt>
                <dd className="font-medium text-foreground">
                  {localCtx.activeTab}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Workflow Progress</dt>
                <dd className="font-medium text-foreground">
                  {localCtx.workflowStep}
                </dd>
              </div>
            </dl>
          ) : null}
        </div>

        {/* Cloud version */}
        <div className="rounded-xl border border-blue-500/40 bg-blue-500/5 p-4">
          <div className="mb-3 flex items-center justify-between border-b border-blue-500/20 pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 dark:text-blue-300">
              <Cloud className="h-3.5 w-3.5" />
              Cloud Version
            </span>
            <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] font-medium text-blue-800 dark:text-blue-300">
              Server v{conflict.serverVersion}
            </span>
          </div>

          {isTask ? (
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="text-muted-foreground">Title</dt>
                <dd className="font-medium text-foreground">
                  {server.title || "—"}
                </dd>
              </div>
              <div className="flex gap-4">
                <div>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="font-medium text-foreground">
                    {server.status || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Priority</dt>
                  <dd className="font-medium text-foreground">
                    {server.priority || "—"}
                  </dd>
                </div>
              </div>
              <div>
                <dt className="text-muted-foreground">Description</dt>
                <dd className="whitespace-pre-wrap text-foreground">
                  {server.description || "No description"}
                </dd>
              </div>
            </dl>
          ) : null}

          {isNote ? (
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-muted-foreground">Title: </span>
                <span className="font-medium text-foreground">
                  {server.title || "Untitled Note"}
                </span>
              </div>
              <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-border/60 bg-background p-2.5 font-sans text-xs text-foreground">
                {server.content || "(Empty note)"}
              </pre>
            </div>
          ) : null}

          {isContext && serverCtx ? (
            <dl className="space-y-1.5 text-xs">
              <div>
                <dt className="text-muted-foreground">Active Tab</dt>
                <dd className="font-medium text-foreground">
                  {serverCtx.activeTab}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Workflow Progress</dt>
                <dd className="font-medium text-foreground">
                  {serverCtx.workflowStep}
                </dd>
              </div>
            </dl>
          ) : null}
        </div>
      </div>

      {/* Optional Manual Merge Editor for Tasks & Notes */}
      {mergeMode && (isTask || isNote) ? (
        <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <GitMerge className="h-3.5 w-3.5" />
              Merged Result (will save as Cloud v{conflict.serverVersion + 1})
            </span>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-muted-foreground">
              Title
              <input
                type="text"
                value={mergeTitle}
                onChange={(e) => setMergeTitle(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </label>

            {isTask ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-xs font-medium text-muted-foreground">
                    Status
                    <select
                      value={mergeStatus}
                      onChange={(e) => setMergeStatus(e.target.value)}
                      className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground"
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-muted-foreground">
                    Priority
                    <select
                      value={mergePriority}
                      onChange={(e) => setMergePriority(e.target.value)}
                      className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </label>
                </div>
                <label className="block text-xs font-medium text-muted-foreground">
                  Description
                  <textarea
                    rows={3}
                    value={mergeDescription}
                    onChange={(e) => setMergeDescription(e.target.value)}
                    className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </label>
              </>
            ) : (
              <label className="block text-xs font-medium text-muted-foreground">
                Note Content
                <textarea
                  rows={6}
                  value={mergeContent}
                  onChange={(e) => setMergeContent(e.target.value)}
                  className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
            )}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={isResolving}
          onClick={() => onResolve(conflict.id, "use_cloud")}
        >
          <Cloud className="mr-1.5 h-3.5 w-3.5" />
          Use Cloud Version
        </Button>

        {(isTask || isNote) && !mergeMode ? (
          <Button
            type="button"
            variant="secondary"
            disabled={isResolving}
            onClick={() => setMergeMode(true)}
          >
            <GitMerge className="mr-1.5 h-3.5 w-3.5" />
            Merge Manually
          </Button>
        ) : null}

        {mergeMode && (isTask || isNote) ? (
          <Button
            type="button"
            disabled={isResolving}
            onClick={handleSaveMerge}
          >
            {isResolving ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="mr-1.5 h-3.5 w-3.5" />
            )}
            Save Merged Version
          </Button>
        ) : (
          <Button
            type="button"
            disabled={isResolving}
            onClick={() => onResolve(conflict.id, "keep_local")}
          >
            {isResolving ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <HardDrive className="mr-1.5 h-3.5 w-3.5" />
            )}
            Keep Local Changes
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Interactive modal for inspecting and resolving sync conflicts side-by-side.
 */
export function ConflictResolutionModal() {
  const conflicts = useConflictStore((state) => state.conflicts);
  const isModalOpen = useConflictStore((state) => state.isModalOpen);
  const selectedConflictId = useConflictStore(
    (state) => state.selectedConflictId
  );
  const isResolving = useConflictStore((state) => state.isResolving);
  const resolveError = useConflictStore((state) => state.resolveError);
  const closeConflictModal = useConflictStore(
    (state) => state.closeConflictModal
  );
  const selectConflict = useConflictStore((state) => state.selectConflict);
  const resolveConflict = useConflictStore((state) => state.resolveConflict);

  if (!isModalOpen || conflicts.length === 0) return null;

  const activeConflict =
    conflicts.find((c) => c.id === selectedConflictId) || conflicts[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <GitCompare className="h-5 w-5 text-rose-600 dark:text-rose-400" />
            <div>
              <h2
                id="conflict-modal-title"
                className="text-base font-semibold text-foreground"
              >
                Resolve Sync Conflict
              </h2>
              <p className="text-xs text-muted-foreground">
                {conflicts.length}{" "}
                {conflicts.length === 1 ? "item requires" : "items require"} your
                decision before syncing
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close conflict modal"
            onClick={closeConflictModal}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {conflicts.length > 1 ? (
          <div className="flex gap-2 overflow-x-auto border-b border-border bg-muted/30 px-6 py-2.5">
            {conflicts.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectConflict(item.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  item.id === activeConflict.id
                    ? "bg-foreground text-background"
                    : "border border-border bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.entityType}:{" "}
                {item.localData?.title ||
                  item.serverData?.title ||
                  item.entityId.slice(0, 8)}
              </button>
            ))}
          </div>
        ) : null}

        <div className="overflow-y-auto p-6">
          <ConflictDetailPanel
            key={activeConflict.id}
            conflict={activeConflict}
            isResolving={isResolving}
            resolveError={resolveError}
            onResolve={resolveConflict}
          />
        </div>
      </div>
    </div>
  );
}
