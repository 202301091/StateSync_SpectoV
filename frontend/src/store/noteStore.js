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
  enqueuePendingOperation,
  generateClientId,
  isNavigatorOffline,
  isNetworkFailure,
} from "@/features/offline/offlineQueue";
import {
  createNoteRequest,
  deleteNoteRequest,
  listNotesRequest,
  updateNoteRequest,
} from "@/features/notes/note.api";
import { noteSchema } from "@/features/notes/note.schema";
import { useAuthStore } from "@/store/authStore";
import { makeConflictId, useConflictStore } from "@/store/conflictStore";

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
          selectedNoteId: state.selectedNoteId || cachedNotes[0]?.id || null,
        };
      });
    }

    if (isNavigatorOffline()) {
      set({ isLoading: false, error: "" });
      return cachedNotes;
    }

    try {
      const response = await listNotesRequest(workspaceId);
      if (userId) {
        await cacheNotes(userId, workspaceId, response.notes);
      }
      const mergedNotes = userId
        ? await getCachedNotes(userId, workspaceId)
        : response.notes;
      const finalNotes = mergedNotes.length > 0 ? mergedNotes : response.notes;

      set((state) => {
        const hasSelected = finalNotes.some(
          (n) => n.id === state.selectedNoteId
        );
        return {
          notes: finalNotes,
          isLoading: false,
          selectedNoteId: hasSelected
            ? state.selectedNoteId
            : finalNotes[0]?.id || null,
        };
      });
      return finalNotes;
    } catch (error) {
      if (isNetworkFailure(error)) {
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
    const userId = getUserId();
    set({ isCreating: true, error: "" });

    const commitOfflineCreate = async () => {
      const now = new Date().toISOString();
      const localNote = {
        id: generateClientId(),
        workspaceId,
        userId,
        title: payload.title || "Untitled Note",
        content: payload.content || "",
        version: 1,
        createdAt: now,
        updatedAt: now,
        _localOnly: true,
      };
      set((state) => ({
        notes: [localNote, ...state.notes],
        selectedNoteId: localNote.id,
        isCreating: false,
        saveStatusByNoteId: {
          ...state.saveStatusByNoteId,
          [localNote.id]: "saved_locally",
        },
        lastSavedAtByNoteId: {
          ...state.lastSavedAtByNoteId,
          [localNote.id]: now,
        },
      }));
      await upsertCachedNote(localNote);
      if (userId) {
        await enqueuePendingOperation({
          userId,
          workspaceId,
          entityType: "note",
          entityId: localNote.id,
          action: "create",
          payload: {
            id: localNote.id,
            title: localNote.title,
            content: localNote.content,
          },
          baseVersion: 0,
        });
      }
      return localNote;
    };

    if (isNavigatorOffline()) {
      return commitOfflineCreate();
    }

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
      if (isNetworkFailure(error)) {
        return commitOfflineCreate();
      }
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

    const baseNote = state.notes.find((n) => n.id === noteId);
    const snapshotTimestamp = draft.updatedAt;

    const commitOfflineSave = async () => {
      const now = new Date().toISOString();
      const localNote = {
        ...(baseNote || { id: noteId, workspaceId, userId, version: 1, createdAt: now }),
        title: parsed.data.title,
        content: parsed.data.content,
        updatedAt: now,
      };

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
          notes: s.notes.map((n) => (n.id === noteId ? localNote : n)),
          draftsByNoteId: nextDrafts,
          saveStatusByNoteId: {
            ...s.saveStatusByNoteId,
            [noteId]: hasNewerEdits ? "dirty" : "saved_locally",
          },
          lastSavedAtByNoteId: {
            ...s.lastSavedAtByNoteId,
            [noteId]: now,
          },
        };
      });

      await upsertCachedNote(localNote);
      if (clearedDraft && userId) {
        await deleteLocalDraft(userId, workspaceId, "note", noteId);
      }
      if (userId) {
        await enqueuePendingOperation({
          userId,
          workspaceId,
          entityType: "note",
          entityId: noteId,
          action: "update",
          payload: parsed.data,
          baseVersion: baseNote?.version ?? 1,
        });
      }
      return localNote;
    };

    if (isNavigatorOffline()) {
      return commitOfflineSave();
    }

    set((s) => ({
      saveStatusByNoteId: { ...s.saveStatusByNoteId, [noteId]: "saving" },
      saveErrorByNoteId: { ...s.saveErrorByNoteId, [noteId]: "" },
    }));

    try {
      const response = await updateNoteRequest(workspaceId, noteId, {
        ...parsed.data,
        ...(typeof baseNote?.version === "number"
          ? { baseVersion: baseNote.version }
          : {}),
      });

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
      if (isNetworkFailure(error)) {
        return commitOfflineSave();
      }
      if (
        error?.response?.status === 409 &&
        error?.response?.data?.details?.code === "VERSION_CONFLICT" &&
        userId
      ) {
        const details = error.response.data.details;
        const conflictId = makeConflictId(userId, "note", noteId);
        await useConflictStore.getState().recordConflicts(userId, [
          {
            id: conflictId,
            opId: `rest_note_${Date.now()}`,
            workspaceId,
            entityType: "note",
            entityId: noteId,
            action: "update",
            localVersion: details.localVersion,
            serverVersion: details.serverVersion,
            localData: {
              ...(baseNote || {}),
              ...parsed.data,
              id: noteId,
              workspaceId,
              version: details.localVersion,
            },
            localPayload: parsed.data,
            serverData: details.serverData,
            message: error.response.data.message,
          },
        ]);
        useConflictStore.getState().openConflictModal(conflictId);
        set((s) => ({
          saveStatusByNoteId: { ...s.saveStatusByNoteId, [noteId]: "error" },
          saveErrorByNoteId: {
            ...s.saveErrorByNoteId,
            [noteId]: "Sync conflict detected — choose which version to keep.",
          },
        }));
        return null;
      }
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
    const baseNote = get().notes.find((n) => n.id === noteId);

    const commitOfflineDelete = async () => {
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
        await enqueuePendingOperation({
          userId,
          workspaceId,
          entityType: "note",
          entityId: noteId,
          action: "delete",
          payload: {},
          baseVersion: baseNote?.version ?? 1,
        });
      }
    };

    if (isNavigatorOffline()) {
      await commitOfflineDelete();
      return;
    }

    try {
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
    } catch (error) {
      if (isNetworkFailure(error)) {
        await commitOfflineDelete();
        return;
      }
      throw error;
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
