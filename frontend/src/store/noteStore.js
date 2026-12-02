import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getApiErrorMessage } from "@/lib/api";
import {
  createNoteRequest,
  deleteNoteRequest,
  listNotesRequest,
  updateNoteRequest,
} from "@/features/notes/note.api";
import { noteSchema } from "@/features/notes/note.schema";

const noopStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

const safeDraftStorage = createJSONStorage(() =>
  typeof window !== "undefined" ? window.localStorage : noopStorage
);

export const useNoteStore = create(
  persist(
    (set, get) => ({
      notes: [],
      currentWorkspaceId: null,
      selectedNoteId: null,
      draftsByNoteId: {},
      saveStatusByNoteId: {},
      saveErrorByNoteId: {},
      lastSavedAtByNoteId: {},
      isLoading: false,
      isCreating: false,
      error: "",

      fetchNotes: async (workspaceId) => {
        const switchingWorkspace = get().currentWorkspaceId !== workspaceId;
        set({
          isLoading: true,
          error: "",
          currentWorkspaceId: workspaceId,
          ...(switchingWorkspace ? { notes: [], selectedNoteId: null } : {}),
        });

        try {
          const response = await listNotesRequest(workspaceId);
          set((state) => {
            const hasSelected = response.notes.some(
              (n) => n.id === state.selectedNoteId
            );
            return {
              notes: response.notes,
              isLoading: false,
              selectedNoteId: hasSelected
                ? state.selectedNoteId
                : response.notes[0]?.id || null,
            };
          });
          return response.notes;
        } catch (error) {
          set({
            isLoading: false,
            error: getApiErrorMessage(error, "Failed to load notes."),
          });
          return null;
        }
      },

      createNote: async (workspaceId, payload = {}) => {
        set({ isCreating: true, error: "" });
        try {
          const response = await createNoteRequest(workspaceId, {
            title: payload.title || "Untitled Note",
            content: payload.content || "",
          });
          set((state) => ({
            notes: [response.note, ...state.notes],
            selectedNoteId: response.note.id,
            isCreating: false,
            saveStatusByNoteId: {
              ...state.saveStatusByNoteId,
              [response.note.id]: "saved",
            },
            lastSavedAtByNoteId: {
              ...state.lastSavedAtByNoteId,
              [response.note.id]: response.note.updatedAt,
            },
          }));
          return response.note;
        } catch (error) {
          set({
            isCreating: false,
            error: getApiErrorMessage(error, "Could not create note."),
          });
          return null;
        }
      },

      updateDraft: (workspaceId, noteId, patch) => {
        if (!workspaceId || !noteId) return;
        set((state) => {
          const baseNote = state.notes.find((n) => n.id === noteId);
          const existingDraft = state.draftsByNoteId[noteId];
          const nextTitle =
            patch.title !== undefined
              ? patch.title
              : existingDraft?.title ?? baseNote?.title ?? "Untitled Note";
          const nextContent =
            patch.content !== undefined
              ? patch.content
              : existingDraft?.content ?? baseNote?.content ?? "";

          const matchesSaved =
            baseNote &&
            nextTitle === baseNote.title &&
            nextContent === (baseNote.content || "");

          if (matchesSaved) {
            const nextDrafts = { ...state.draftsByNoteId };
            delete nextDrafts[noteId];
            return {
              draftsByNoteId: nextDrafts,
              saveStatusByNoteId: {
                ...state.saveStatusByNoteId,
                [noteId]: "saved",
              },
              saveErrorByNoteId: {
                ...state.saveErrorByNoteId,
                [noteId]: "",
              },
            };
          }

          return {
            draftsByNoteId: {
              ...state.draftsByNoteId,
              [noteId]: {
                noteId,
                workspaceId,
                title: nextTitle,
                content: nextContent,
                updatedAt: new Date().toISOString(),
                isDirty: true,
              },
            },
            saveStatusByNoteId: {
              ...state.saveStatusByNoteId,
              [noteId]: "dirty",
            },
            saveErrorByNoteId: {
              ...state.saveErrorByNoteId,
              [noteId]: "",
            },
          };
        });
      },

      saveNoteDraft: async (workspaceId, noteId) => {
        const state = get();
        const draft = state.draftsByNoteId[noteId];
        if (!draft) return null;

        const parsed = noteSchema.safeParse({
          title: draft.title,
          content: draft.content,
        });

        if (!parsed.success) {
          const message =
            parsed.error.issues[0]?.message || "Invalid note content.";
          set((s) => ({
            saveStatusByNoteId: { ...s.saveStatusByNoteId, [noteId]: "error" },
            saveErrorByNoteId: { ...s.saveErrorByNoteId, [noteId]: message },
          }));
          return null;
        }

        const snapshotTimestamp = draft.updatedAt;
        set((s) => ({
          saveStatusByNoteId: { ...s.saveStatusByNoteId, [noteId]: "saving" },
          saveErrorByNoteId: { ...s.saveErrorByNoteId, [noteId]: "" },
        }));

        try {
          const response = await updateNoteRequest(
            workspaceId,
            noteId,
            parsed.data
          );

          set((s) => {
            const latestDraft = s.draftsByNoteId[noteId];
            // Keep newer keystrokes intact if the user kept typing while PATCH was in flight.
            const hasNewerEdits =
              latestDraft && latestDraft.updatedAt !== snapshotTimestamp;
            const nextDrafts = { ...s.draftsByNoteId };
            if (!hasNewerEdits) {
              delete nextDrafts[noteId];
            }

            return {
              notes: s.notes.map((n) =>
                n.id === noteId ? response.note : n
              ),
              draftsByNoteId: nextDrafts,
              saveStatusByNoteId: {
                ...s.saveStatusByNoteId,
                [noteId]: hasNewerEdits ? "dirty" : "saved",
              },
              lastSavedAtByNoteId: {
                ...s.lastSavedAtByNoteId,
                [noteId]: response.note.updatedAt,
              },
            };
          });

          return response.note;
        } catch (error) {
          set((s) => ({
            saveStatusByNoteId: { ...s.saveStatusByNoteId, [noteId]: "error" },
            saveErrorByNoteId: {
              ...s.saveErrorByNoteId,
              [noteId]: getApiErrorMessage(
                error,
                "Failed to save note. Your unfinished draft is still safe locally."
              ),
            },
          }));
          return null;
        }
      },

      discardDraft: (noteId) => {
        set((state) => {
          const nextDrafts = { ...state.draftsByNoteId };
          delete nextDrafts[noteId];
          return {
            draftsByNoteId: nextDrafts,
            saveStatusByNoteId: {
              ...state.saveStatusByNoteId,
              [noteId]: "idle",
            },
            saveErrorByNoteId: {
              ...state.saveErrorByNoteId,
              [noteId]: "",
            },
          };
        });
      },

      deleteNote: async (workspaceId, noteId) => {
        await deleteNoteRequest(workspaceId, noteId);
        set((state) => {
          const remainingNotes = state.notes.filter((n) => n.id !== noteId);
          const nextDrafts = { ...state.draftsByNoteId };
          delete nextDrafts[noteId];
          return {
            notes: remainingNotes,
            draftsByNoteId: nextDrafts,
            selectedNoteId:
              state.selectedNoteId === noteId
                ? remainingNotes[0]?.id || null
                : state.selectedNoteId,
          };
        });
      },

      selectNote: (noteId) => set({ selectedNoteId: noteId }),

      resetNotes: () =>
        set({
          notes: [],
          currentWorkspaceId: null,
          selectedNoteId: null,
          draftsByNoteId: {},
          saveStatusByNoteId: {},
          saveErrorByNoteId: {},
          lastSavedAtByNoteId: {},
          isLoading: false,
          isCreating: false,
          error: "",
        }),
    }),
    {
      name: "statesync_note_drafts",
      storage: safeDraftStorage,
      partialize: (state) => ({
        draftsByNoteId: state.draftsByNoteId,
      }),
    }
  )
);
