import { computeTextStats } from "@/features/notes/note.schema";
import {
  DEFAULT_TASK_FILTERS,
  normalizeTaskFilters,
} from "@/features/tasks/task.filters";
import { useNoteStore } from "@/store/noteStore";
import { useTaskFilterStore } from "@/store/taskFilterStore";
import { useTaskStore } from "@/store/taskStore";
import { useWorkspaceUiStore } from "@/store/workspaceUiStore";

/**
 * Build a JSON-serializable snapshot of the user's current workspace context
 * without duplicating server lists or storing secrets/tokens.
 */
export function buildWorkspaceContext(explicitWorkspaceId = null) {
  const ui = useWorkspaceUiStore.getState();
  const taskState = useTaskStore.getState();
  const filterState = useTaskFilterStore.getState();
  const noteState = useNoteStore.getState();

  const workspaceId = explicitWorkspaceId || ui.workspaceId || null;
  const selectedTask = taskState.tasks.find(
    (task) => task.id === taskState.selectedTaskId
  );
  const selectedNote = noteState.notes.find(
    (note) => note.id === noteState.selectedNoteId
  );
  const activeNoteDraft = noteState.selectedNoteId
    ? noteState.draftsByNoteId[noteState.selectedNoteId] || null
    : null;

  const workspaceNoteDrafts = Object.values(noteState.draftsByNoteId).filter(
    (draft) => !workspaceId || draft.workspaceId === workspaceId
  );

  const activeNoteContent =
    activeNoteDraft?.content ?? selectedNote?.content ?? "";
  const noteStats = selectedNote ? computeTextStats(activeNoteContent) : null;

  const rawFilters = workspaceId
    ? filterState.filtersByWorkspace[workspaceId]
    : null;

  return {
    workspaceId,
    navigation: {
      currentRoute:
        ui.currentRoute ||
        (workspaceId ? `/workspaces/${workspaceId}` : "/dashboard"),
      activeTab: ui.activeTab,
    },
    selection: {
      selectedTaskId: taskState.selectedTaskId,
      selectedNoteId: noteState.selectedNoteId,
      selectedComponentId: ui.selectedComponentId,
    },
    uiState: {
      sidebarOpen: !ui.isSidebarCollapsed,
      activePanel: ui.activePanel,
      scrollPosition: ui.scrollPosition,
    },
    taskContext: {
      isEditingTask: taskState.isEditingTask,
      currentTaskStatus: selectedTask?.status || null,
      unsavedTaskDraft: taskState.unsavedTaskDraft,
      pendingOperation: taskState.pendingOperation,
    },
    drafts: {
      noteDrafts: workspaceNoteDrafts,
    },
    temporaryState: {
      noteStats,
    },
    preferences: normalizeTaskFilters(rawFilters || DEFAULT_TASK_FILTERS),
  };
}
