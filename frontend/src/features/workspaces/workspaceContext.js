import { computeTextStats } from "@/features/notes/note.schema";
import {
  DEFAULT_TASK_FILTERS,
  hasActiveTaskFilters,
  normalizeTaskFilters,
} from "@/features/tasks/task.filters";
import {
  computeWorkflowMetrics,
  createDefaultWorkflowState,
} from "@/features/workflow/workflowHelpers";
import { useNoteStore } from "@/store/noteStore";
import { useTaskFilterStore } from "@/store/taskFilterStore";
import { useTaskStore } from "@/store/taskStore";
import { useWorkflowStore } from "@/store/workflowStore";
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
  const workflowState = useWorkflowStore.getState();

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

  const workflow = workspaceId
    ? workflowState.workflowsByWorkspace[workspaceId] ||
      createDefaultWorkflowState()
    : createDefaultWorkflowState();

  const temporaryCalculations = computeWorkflowMetrics(workflow.temporaryInputs);
  const effectiveSelectedComponent =
    ui.activeTab === "builder" && workflow.selectedComponentId
      ? workflow.selectedComponentId
      : ui.selectedComponentId;

  return {
    workspaceId,
    savedAt: new Date().toISOString(),
    navigation: {
      currentRoute:
        ui.currentRoute ||
        (workspaceId ? `/workspaces/${workspaceId}` : "/dashboard"),
      activeTab: ui.activeTab,
    },
    selection: {
      selectedTaskId: taskState.selectedTaskId,
      selectedNoteId: noteState.selectedNoteId,
      selectedComponentId: effectiveSelectedComponent,
    },
    uiState: {
      sidebarOpen: !ui.isSidebarCollapsed,
      activePanel: ui.activePanel,
      scrollPosition: ui.scrollPosition,
    },
    workflow: {
      workflowId: "workspace_dashboard_builder",
      currentStep: workflow.currentStep,
      completedSteps: workflow.completedSteps,
      dashboardTitle: workflow.dashboardTitle,
      dashboardPurpose: workflow.dashboardPurpose,
      components: workflow.components,
      selectedComponentId: workflow.selectedComponentId,
      lastSavedAt: workflow.lastSavedAt,
    },
    temporaryState: {
      temporaryInputs: workflow.temporaryInputs,
      temporaryCalculations,
      noteStats,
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
    preferences: normalizeTaskFilters(rawFilters || DEFAULT_TASK_FILTERS),
  };
}

/**
 * Determine whether a captured context contains meaningful user state worth
 * offering a Resume Work prompt for.
 */
export function hasMeaningfulContext(context) {
  if (!context?.workspaceId) return false;
  const activeTab = context.navigation?.activeTab || "overview";
  const hasSelection = Boolean(
    context.selection?.selectedTaskId ||
      context.uiState?.activePanel ||
      context.workflow?.selectedComponentId
  );
  const hasWorkflowWork = Boolean(
    (context.workflow?.currentStep || 1) > 1 ||
      (context.workflow?.components?.length || 0) > 0 ||
      context.workflow?.dashboardTitle?.trim()
  );
  const hasDrafts = Boolean(
    context.taskContext?.unsavedTaskDraft ||
      (context.drafts?.noteDrafts?.length || 0) > 0
  );
  const hasFilters = hasActiveTaskFilters(context.preferences);
  const hasScroll = (context.uiState?.scrollPosition || 0) > 50;
  const nonDefaultTab = activeTab !== "overview";

  return (
    nonDefaultTab ||
    hasSelection ||
    hasWorkflowWork ||
    hasDrafts ||
    hasFilters ||
    hasScroll
  );
}
