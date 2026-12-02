"use client";

import { useEffect, useMemo } from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NoteEditor } from "@/features/notes/components/NoteEditor";
import { NotesList } from "@/features/notes/components/NotesList";
import { useNoteStore } from "@/store/noteStore";
import { useWorkspaceUiStore } from "@/store/workspaceUiStore";

/**
 * Notes & Drafts workspace view combining the notes list and debounced editor.
 */
export function NotesView({ workspaceId }) {
  const notes = useNoteStore((state) => state.notes);
  const selectedNoteId = useNoteStore((state) => state.selectedNoteId);
  const draftsByNoteId = useNoteStore((state) => state.draftsByNoteId);
  const saveStatusByNoteId = useNoteStore((state) => state.saveStatusByNoteId);
  const saveErrorByNoteId = useNoteStore((state) => state.saveErrorByNoteId);
  const lastSavedAtByNoteId = useNoteStore(
    (state) => state.lastSavedAtByNoteId
  );
  const isLoading = useNoteStore((state) => state.isLoading);
  const isCreating = useNoteStore((state) => state.isCreating);
  const error = useNoteStore((state) => state.error);

  const fetchNotes = useNoteStore((state) => state.fetchNotes);
  const createNote = useNoteStore((state) => state.createNote);
  const updateDraft = useNoteStore((state) => state.updateDraft);
  const saveNoteDraft = useNoteStore((state) => state.saveNoteDraft);
  const discardDraft = useNoteStore((state) => state.discardDraft);
  const deleteNote = useNoteStore((state) => state.deleteNote);
  const selectNote = useNoteStore((state) => state.selectNote);
  const setUiPanel = useWorkspaceUiStore((state) => state.setUiPanel);

  useEffect(() => {
    if (workspaceId) {
      fetchNotes(workspaceId);
    }
  }, [workspaceId, fetchNotes]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || null,
    [notes, selectedNoteId]
  );

  useEffect(() => {
    setUiPanel({
      activePanel: selectedNote ? "note-editor" : null,
      selectedComponentId: selectedNote ? "note-editor" : "notes-panel",
    });
  }, [selectedNote, setUiPanel]);

  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fetchNotes(workspaceId)}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      ) : null}

      {isLoading && notes.length === 0 ? (
        <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-border bg-card">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading notes...</span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
          <NotesList
            notes={notes}
            selectedNoteId={selectedNoteId}
            draftsByNoteId={draftsByNoteId}
            isCreating={isCreating}
            onSelectNote={selectNote}
            onCreateNote={() => createNote(workspaceId)}
          />

          <NoteEditor
            key={selectedNote?.id || "empty"}
            workspaceId={workspaceId}
            note={selectedNote}
            draft={selectedNote ? draftsByNoteId[selectedNote.id] : null}
            saveStatus={
              selectedNote ? saveStatusByNoteId[selectedNote.id] || "idle" : "idle"
            }
            saveError={
              selectedNote ? saveErrorByNoteId[selectedNote.id] || "" : ""
            }
            lastSavedAt={
              selectedNote ? lastSavedAtByNoteId[selectedNote.id] : null
            }
            onChangeDraft={updateDraft}
            onSaveNow={saveNoteDraft}
            onDiscardDraft={discardDraft}
            onDeleteNote={deleteNote}
          />
        </div>
      )}
    </div>
  );
}
