import { cancelScheduledSyncRetries } from "@/features/sync/syncEngine";
import { useConflictStore } from "@/store/conflictStore";
import { useNoteStore } from "@/store/noteStore";
import { useSyncStatusStore } from "@/store/syncStatusStore";
import { useTaskFilterStore } from "@/store/taskFilterStore";
import { useTaskStore } from "@/store/taskStore";
import { useWorkflowStore } from "@/store/workflowStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { useWorkspaceUiStore } from "@/store/workspaceUiStore";

/**
 * Reset all user-scoped feature stores on logout or session expiry.
 */
export function resetFeatureStores() {
  cancelScheduledSyncRetries();
  useWorkspaceStore.getState().resetWorkspaces();
  useTaskStore.getState().resetTasks();
  useTaskFilterStore.getState().clearAllTaskFilters();
  useNoteStore.getState().resetNotes();
  useWorkflowStore.getState().resetAllWorkflows();
  useWorkspaceUiStore.getState().resetWorkspaceUi();
  useConflictStore.getState().resetConflicts();
  useSyncStatusStore.getState().resetSyncStatus();
}
