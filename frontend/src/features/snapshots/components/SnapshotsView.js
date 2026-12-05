"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  HardDrive,
  History,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getLocalPersistenceSummary } from "@/features/localPersistence/localRepository";
import { useAuthStore } from "@/store/authStore";
import { useSnapshotStore } from "@/store/snapshotStore";
import { useSyncStatusStore } from "@/store/syncStatusStore";

function formatTimestamp(iso) {
  if (!iso) return "Unknown time";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Versioned checkpoints management + cross-device cloud vs local state inspector.
 */
export function SnapshotsView({ workspaceId, onAfterRestore }) {
  const userId = useAuthStore((state) => state.user?.id);
  const snapshots = useSnapshotStore((state) => state.snapshots);
  const isLoading = useSnapshotStore((state) => state.isLoading);
  const isCreating = useSnapshotStore((state) => state.isCreating);
  const isRestoring = useSnapshotStore((state) => state.isRestoring);
  const pendingNewerConfirm = useSnapshotStore(
    (state) => state.pendingNewerConfirm
  );
  const error = useSnapshotStore((state) => state.error);
  const lastRestoredMessage = useSnapshotStore(
    (state) => state.lastRestoredMessage
  );
  const fetchSnapshots = useSnapshotStore((state) => state.fetchSnapshots);
  const createSnapshot = useSnapshotStore((state) => state.createSnapshot);
  const restoreSnapshot = useSnapshotStore((state) => state.restoreSnapshot);
  const deleteSnapshot = useSnapshotStore((state) => state.deleteSnapshot);
  const clearPendingNewerConfirm = useSnapshotStore(
    (state) => state.clearPendingNewerConfirm
  );

  const isOnline = useSyncStatusStore((state) => state.isOnline);
  const pendingCount = useSyncStatusStore((state) => state.pendingCount);

  const [label, setLabel] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [localSummary, setLocalSummary] = useState({
    tasks: 0,
    notes: 0,
    drafts: 0,
    contexts: 0,
    snapshots: 0,
  });

  useEffect(() => {
    if (workspaceId) {
      fetchSnapshots(workspaceId);
    }
  }, [workspaceId, fetchSnapshots]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    getLocalPersistenceSummary(userId).then((summary) => {
      if (active) setLocalSummary(summary);
    });
    return () => {
      active = false;
    };
  }, [userId, snapshots.length, pendingCount]);

  async function handleCreateSubmit(e) {
    e.preventDefault();
    const created = await createSnapshot(workspaceId, { label });
    if (created) {
      setLabel("");
    }
  }

  async function handleRestore(snapshotId, confirmOverwriteNewer = false) {
    const result = await restoreSnapshot(workspaceId, snapshotId, {
      confirmOverwriteNewer,
    });
    if (result && !result.requiresConfirmation && onAfterRestore) {
      onAfterRestore(result);
    }
  }

  return (
    <div className="space-y-6">
      {/* Device-local vs Cloud State Architecture Clarity */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <HardDrive className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              This Browser Only (IndexedDB)
            </CardTitle>
            <CardDescription className="text-xs">
              Stored locally on this device so you can keep working offline. Not
              automatically visible on other devices until synced.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3 text-xs">
            <span className="rounded-md border border-border bg-background px-2.5 py-1">
              Pending Sync Queue: <strong>{pendingCount}</strong>
            </span>
            <span className="rounded-md border border-border bg-background px-2.5 py-1">
              Local Drafts: <strong>{localSummary.drafts}</strong>
            </span>
            <span className="rounded-md border border-border bg-background px-2.5 py-1">
              Cached Contexts: <strong>{localSummary.contexts}</strong>
            </span>
          </CardContent>
        </Card>

        <Card className="border-blue-500/30 bg-blue-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Cloud className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Cloud Recovery &amp; Checkpoints (PostgreSQL)
            </CardTitle>
            <CardDescription className="text-xs">
              Shared account state retrieved when signing in on a second device,
              new browser, or incognito session.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3 text-xs">
            <span className="rounded-md border border-border bg-background px-2.5 py-1">
              Connection: <strong>{isOnline ? "Online" : "Offline"}</strong>
            </span>
            <span className="rounded-md border border-border bg-background px-2.5 py-1">
              Saved Snapshots: <strong>{snapshots.length}</strong>
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Create Checkpoint Form */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Camera className="h-4 w-4" />
            Save Versioned Checkpoint
          </CardTitle>
          <CardDescription>
            Captures your active tab, selected task/component, filters, and
            multi-step workflow stage into PostgreSQL for cross-device rollback.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreateSubmit}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Checkpoint label (e.g. Sprint Review Ready)"
              maxLength={120}
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={isCreating || !isOnline}
              className="shrink-0"
            >
              {isCreating ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Camera className="mr-1.5 h-4 w-4" />
                  Create Snapshot
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {lastRestoredMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{lastRestoredMessage}</span>
        </div>
      ) : null}

      {pendingNewerConfirm ? (
        <div
          role="alertdialog"
          className="space-y-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4 text-xs text-amber-950 dark:text-amber-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <p className="font-semibold">
                Newer cloud changes exist after &ldquo;
                {pendingNewerConfirm.details?.snapshotLabel}&rdquo; (v
                {pendingNewerConfirm.details?.snapshotVersion})
              </p>
              <p className="opacity-90">
                Snapshot captured:{" "}
                {formatTimestamp(pendingNewerConfirm.details?.snapshotCreatedAt)}{" "}
                · Latest cloud activity:{" "}
                {formatTimestamp(
                  pendingNewerConfirm.details?.latestCloudUpdatedAt
                )}
              </p>
              <p className="opacity-90">
                Restoring will roll back your workspace navigation, filters, and
                workflow stage to this checkpoint while leaving your database
                tasks and notes safely intact.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={clearPendingNewerConfirm}
              disabled={isRestoring}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isRestoring}
              onClick={() =>
                handleRestore(pendingNewerConfirm.snapshotId, true)
              }
            >
              {isRestoring ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              )}
              Confirm &amp; Restore Checkpoint
            </Button>
          </div>
        </div>
      ) : null}

      {/* Snapshot History List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <History className="h-4 w-4" />
            Snapshot History
          </h3>
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading...
            </span>
          ) : null}
        </div>

        {!isLoading && snapshots.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No checkpoints saved yet. Create a snapshot above to capture your
              workflow state for safe rollback or cross-device handoff.
            </CardContent>
          </Card>
        ) : null}

        {snapshots.map((snap) => {
          const ctx = snap.snapshotData?.context || snap.snapshotData || {};
          const meta = snap.snapshotData?.meta || {};
          const isExpanded = expandedId === snap.id;

          return (
            <Card key={snap.id}>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {snap.label}
                      </span>
                      <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                        v{snap.version}
                      </span>
                      {meta.deviceLabel ? (
                        <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
                          {meta.deviceLabel}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Captured {formatTimestamp(snap.createdAt)} · Tab:{" "}
                      <strong className="text-foreground">
                        {ctx.navigation?.activeTab || "overview"}
                      </strong>
                      {ctx.workflow?.currentStep
                        ? ` · Builder Step ${ctx.workflow.currentStep}`
                        : ""}
                      {typeof meta.taskCount === "number"
                        ? ` · ${meta.taskCount} tasks, ${meta.noteCount || 0} notes`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : snap.id)
                      }
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="mr-1 h-3.5 w-3.5" />
                          Hide Metadata
                        </>
                      ) : (
                        <>
                          <ChevronDown className="mr-1 h-3.5 w-3.5" />
                          Inspect
                        </>
                      )}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      disabled={isRestoring || !isOnline}
                      onClick={() => handleRestore(snap.id, false)}
                    >
                      <RotateCcw className="mr-1 h-3 w-3" />
                      Restore
                    </Button>

                    {confirmDeleteId === snap.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="destructive"
                          size="xs"
                          onClick={async () => {
                            await deleteSnapshot(workspaceId, snap.id);
                            setConfirmDeleteId(null);
                          }}
                        >
                          Confirm
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Delete snapshot"
                        onClick={() => setConfirmDeleteId(snap.id)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {isExpanded ? (
                  <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-muted/40 p-3 text-[11px] text-foreground">
                    {JSON.stringify(
                      {
                        snapshotId: snap.id,
                        version: snap.version,
                        navigation: ctx.navigation || null,
                        selection: ctx.selection || null,
                        workflow: ctx.workflow || null,
                        temporaryState: ctx.temporaryState || null,
                        preferences: ctx.preferences || null,
                        meta,
                      },
                      null,
                      2
                    )}
                  </pre>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
