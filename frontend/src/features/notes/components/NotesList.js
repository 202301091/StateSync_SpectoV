"use client";

import { FileText, Loader2, Plus } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

/**
 * Sidebar list of workspace notes with unsaved-draft indicators.
 */
export function NotesList({
  notes,
  selectedNoteId,
  draftsByNoteId,
  isCreating,
  onSelectNote,
  onCreateNote,
}) {
  return (
    <aside className="flex flex-col rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-3">
        <div>
          <h4 className="text-sm font-semibold">Notes ({notes.length})</h4>
          <p className="text-[11px] text-muted-foreground">
            Autosaved with draft protection
          </p>
        </div>

        <Button
          type="button"
          size="xs"
          onClick={onCreateNote}
          disabled={isCreating}
        >
          {isCreating ? (
            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
          ) : (
            <Plus className="mr-1 h-3 w-3" />
          )}
          New
        </Button>
      </div>

      {notes.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 text-center">
          <FileText className="mb-2 h-5 w-5 text-muted-foreground" />
          <p className="text-xs font-medium text-foreground">No notes yet</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Create a note to capture drafts and ideas.
          </p>
        </div>
      ) : (
        <div className="max-h-120 divide-y divide-border overflow-y-auto">
          {notes.map((note) => {
            const draft = draftsByNoteId[note.id];
            const displayTitle = draft?.title ?? note.title;
            const displayContent = draft?.content ?? note.content;
            const isSelected = note.id === selectedNoteId;

            return (
              <button
                key={note.id}
                type="button"
                onClick={() => onSelectNote(note.id)}
                className={cn(
                  "flex w-full flex-col gap-1 px-3.5 py-3 text-left transition-colors",
                  isSelected
                    ? "bg-primary/10"
                    : "hover:bg-muted/50"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-foreground">
                    {displayTitle || "Untitled Note"}
                  </span>
                  {draft ? (
                    <span className="shrink-0 rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                      Draft
                    </span>
                  ) : null}
                </div>

                <p className="line-clamp-2 text-xs text-muted-foreground">
                  {displayContent?.trim() || "Empty note..."}
                </p>

                <span className="text-[10px] text-muted-foreground">
                  Updated{" "}
                  {new Date(draft?.updatedAt || note.updatedAt).toLocaleTimeString(
                    undefined,
                    { hour: "2-digit", minute: "2-digit" }
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
}
