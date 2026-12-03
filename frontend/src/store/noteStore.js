import { create } from "zustand";
import { getApiErrorMessage } from "@/lib/api";
import {
  cacheNotes,
  deleteCachedNote,
  deleteLocalDraft,
  getCachedNotes,
  getLocalDrafts,
  saveLocalDraft,
  upsertCachedNote,
} from "@/features/localPersistence/localRepository";
import {
  createNoteRequest,
  deleteNoteRequest,
  listNotesRequest,
  updateNoteRequest,
} from "@/features/notes/note.api";
import { noteSchema } from "@/features/notes/note.schema";
import { useAuthStore } from "@/store/authStore";

function getUserId() {
  return useAuthStore.getState().user?.id || null;
}

export const useNoteStore = create((set, get) => ({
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
    const userId = getUserId();
    const switchingWorkspace = get().currentWorkspaceId !== workspaceId;
    set({
      isLoading: true,
      error: "",
      currentWorkspaceId: workspaceId,
      ...(switchingWorkspace ? { notes: [], selectedNoteId: null } : {}),
    });

    const [cachedNotes, storedDrafts] = userId
      ? await Promise.all([
          getCachedNotes(userId, workspaceId),
          getLocalDrafts(userId, "note"),
        ])
      : [[], []];

    if (cachedNotes.length > 0 || storedDrafts.length > 0) {
      set((state) => {
        const mergedDrafts = { ...state.draftsByNoteId };
        for (const row of storedDrafts) {
          if (row.workspaceId === workspaceId) {
            mergedDrafts[row.entityId] = {
              noteId: row.entityId,
              workspaceId: row.workspaceId,
              title: row.title,
              content: row.content,
              updatedAt: row.updatedAt,
              isDirty: true,
            };
          }
        }
        return {
          ...(cachedNotes.length > 0 ? { notes: cachedNotes } : {}),
          draftsByNoteId: mergedDrafts,
          selectedNoteId:
            state.selectedNoteId || cachedNotes[0]?.id || null,
        };
      });
    }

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
      if (userId) {
        await cacheNotes(userId, workspaceId, response.notes);
      }
      return response.notes;
    } catch (error) {
      if (!error?.response && cachedNotes.length > 0) {
        set({ isLoading: false, error: "" });
        return cachedNotes;
      }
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
      await upsertCachedNote(response.note);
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
    const userId = getUserId();
    let draftToPersist = null;
    let shouldDeleteDraft = false;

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
        shouldDeleteDraft = true;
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

      draftToPersist = {
        noteId,
        workspaceId,
        title: nextTitle,
        content: nextContent,
        updatedAt: new Date().toISOString(),
        isDirty: true,
      };

      return {
        draftsByNoteId: {
          ...state.draftsByNoteId,
          [noteId]: draftToPersist,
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

    if (userId) {
      if (shouldDeleteDraft) {
        deleteLocalDraft(userId, workspaceId, "note", noteId);
      } else if (draftToPersist) {
        saveLocalDraft(userId, workspaceId, "note", noteId, {
          title: draftToPersist.title,
          content: draftToPersist.content,
          updatedAt: draftToPersist.updatedAt,
          isDirty: true,
        });
      }
    }
  },

  saveNoteDraft: async (workspaceId, noteId) => {
    const userId = getUserId();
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

      let clearedDraft = false;
      set((s) => {
        const latestDraft = s.draftsByNoteId[noteId];
        const hasNewerEdits =
          latestDraft && latestDraft.updatedAt !== snapshotTimestamp;
        const nextDrafts = { ...s.draftsByNoteId };
        if (!hasNewerEdits) {
          delete nextDrafts[noteId];
          clearedDraft = true;
        }

        return {
          notes: s.notes.map((n) => (n.id === noteId ? response.note : n)),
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

      await upsertCachedNote(response.note);
      if (clearedDraft && userId) {
        await deleteLocalDraft(userId, workspaceId, "note", noteId);
      }

      return response.note;
    } catch (error) {
      set((s) => ({
        saveStatusByNoteId: { ...s.saveStatusByNoteId, [noteId]: "error" },
        saveErrorByNoteId: {
          ...s.saveErrorByNoteId,
          [noteId]: getApiErrorMessage(
            error,
            "Failed to save note. Your unfinished draft is safe in IndexedDB."
          ),
        },
      }));
      return null;
    }
  },

  discardDraft: (noteId) => {
    const userId = getUserId();
    const workspaceId = get().currentWorkspaceId;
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
    if (userId && workspaceId) {
      deleteLocalDraft(userId, workspaceId, "note", noteId);
    }
  },

  deleteNote: async (workspaceId, noteId) => {
    const userId = getUserId();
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
    await deleteCachedNote(noteId);
    if (userId) {
      await deleteLocalDraft(userId, workspaceId, "note", noteId);
    }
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
}));
