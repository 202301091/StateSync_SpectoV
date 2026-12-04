"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  GitCompare,
  HardDrive,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { computeTextStats } from "@/features/notes/note.schema";
import { useConflictStore } from "@/store/conflictStore";

const AUTOSAVE_DEBOUNCE_MS = 800;

/**
 * Note & draft editor with immediate local draft capture and debounced cloud autosave.
 */
export function NoteEditor({
  workspaceId,
  note,
  draft,
  saveStatus,
  saveError,
  lastSavedAt,
  onChangeDraft,
  onSaveNow,
  onDiscardDraft,
  onDeleteNote,
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const conflicts = useConflictStore((state) => state.conflicts);
  const openConflictModal = useConflictStore(
    (state) => state.openConflictModal
  );
  const noteConflict = note
    ? conflicts.find((c) => c.entityType === "note" && c.entityId === note.id)
    : null;

  const activeTitle = draft ? draft.title : note?.title || "";
  const activeContent = draft ? draft.content : note?.content || "";
  const hasUnsavedDraft = Boolean(draft?.isDirty);
  const stats = computeTextStats(activeContent);

  // Debounce server saves so rapid typing updates the local draft immediately without spamming PATCH.
  useEffect(() => {
    if (!note || !hasUnsavedDraft || saveStatus === "error") return undefined;

    const timer = setTimeout(() => {
      onSaveNow(workspaceId, note.id);
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [
    workspaceId,
    note,
    hasUnsavedDraft,
    activeTitle,
    activeContent,
    saveStatus,
    onSaveNow,
  ]);

  if (!note) {
    return (
      <div className="flex min-h-96 items-center justify-center rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
        Select a note from the list or create a new one to start writing.
      </div>
    );
  }

  const effectiveStatus =
    saveStatus === "saving"
      ? "saving"
      : saveStatus === "error"
      ? "error"
      : hasUnsavedDraft
      ? "dirty"
      : saveStatus === "saved_locally"
      ? "saved_locally"
      : "saved";

  async function handleConfirmDelete() {
    setIsDeleting(true);
    try {
      await onDeleteNote(workspaceId, note.id);
    } finally {
      setIsDeleting(false);
      setConfirmingDelete(false);
    }
  }

  return (
    <div className="flex flex-col rounded-xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2 text-xs">
          {effectiveStatus === "saving" ? (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving...
            </span>
          ) : effectiveStatus === "dirty" ? (
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5" />
              Unsaved draft (autosaving...)
            </span>
          ) : effectiveStatus === "error" || noteConflict ? (
            <span className="inline-flex items-center gap-1.5 text-destructive">
              <AlertCircle className="h-3.5 w-3.5" />
              {noteConflict
                ? "Sync conflict detected"
                : "Save failed — draft kept locally"}
            </span>
          ) : effectiveStatus === "saved_locally" ? (
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
              <HardDrive className="h-3.5 w-3.5" />
              Saved locally (pending sync)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Saved
              {lastSavedAt || note.updatedAt
                ? ` at ${new Date(
                    lastSavedAt || note.updatedAt
                  ).toLocaleTimeString(undefined, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : ""}
            </span>
          )}

          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
            v{note.version || 1}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {noteConflict ? (
            <Button
              type="button"
              variant="destructive"
              size="xs"
              onClick={() => openConflictModal(noteConflict.id)}
            >
              <GitCompare className="mr-1 h-3 w-3" />
              Resolve
            </Button>
          ) : null}

          {hasUnsavedDraft ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => onDiscardDraft(note.id)}
                disabled={effectiveStatus === "saving"}
              >
                <RotateCcw className="mr-1 h-3 w-3" />
                Discard draft
              </Button>
              <Button
                type="button"
                size="xs"
                onClick={() => onSaveNow(workspaceId, note.id)}
                disabled={effectiveStatus === "saving"}
              >
                <Save className="mr-1 h-3 w-3" />
                {effectiveStatus === "error" ? "Retry save" : "Save now"}
              </Button>
            </>
          ) : null}

          {!confirmingDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Delete note"
              className="text-muted-foreground hover:text-destructive"
              onClick={() => setConfirmingDelete(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="destructive"
                size="xs"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Confirm"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => setConfirmingDelete(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
            </div>
          )}
        </div>
      </div>

      {saveError || noteConflict ? (
        <div
          role="alert"
          className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              {saveError ||
                noteConflict?.message ||
                "Sync conflict detected — choose which version to keep."}
            </span>
          </div>
          {noteConflict ? (
            <Button
              type="button"
              variant="destructive"
              size="xs"
              onClick={() => openConflictModal(noteConflict.id)}
            >
              Resolve
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-3 p-4">
        <Input
          aria-label="Note title"
          value={activeTitle}
          onChange={(e) =>
            onChangeDraft(workspaceId, note.id, { title: e.target.value })
          }
          placeholder="Note title..."
          className="h-10 border-transparent bg-muted/40 text-base font-semibold focus-visible:border-ring focus-visible:bg-background"
        />

        <Textarea
          aria-label="Note content"
          value={activeContent}
          onChange={(e) =>
            onChangeDraft(workspaceId, note.id, { content: e.target.value })
          }
          placeholder="Write workspace notes, meeting thoughts, or unfinished drafts here. Your typing is protected immediately..."
          className="min-h-80 resize-y border-border/80 bg-background text-sm leading-relaxed"
        />
      </div>

      <div className="flex items-center justify-between border-t border-border px-4 py-2 text-xs text-muted-foreground">
        <span>
          {stats.wordCount} {stats.wordCount === 1 ? "word" : "words"} ·{" "}
          {stats.charCount} chars
        </span>
        <span>Debounced autosave ({AUTOSAVE_DEBOUNCE_MS}ms)</span>
      </div>
    </div>
  );
}
