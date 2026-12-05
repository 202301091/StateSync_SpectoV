import {
  deleteLocalDraft,
  getCachedWorkspaceById,
  getCachedWorkspaces,
  getLatestWorkspaceContextForUser,
  getLocalDrafts,
  getWorkspaceContextLocally,
  saveLocalDraft,
} from "@/features/localPersistence/localRepository";
import { getLocalDb, makeContextKey } from "@/lib/localDb";
import {
  getLatestCloudContextRequest,
  getWorkspaceCloudContextRequest,
} from "@/features/cloud/cloudContext.api";
import { getWorkspaceRequest } from "@/features/workspaces/workspace.api";
import { hasMeaningfulContext } from "@/features/workspaces/workspaceContext";
import { useNoteStore } from "@/store/noteStore";
import { useTaskFilterStore } from "@/store/taskFilterStore";
import { useTaskStore } from "@/store/taskStore";
import { useWorkflowStore } from "@/store/workflowStore";
import { useWorkspaceUiStore } from "@/store/workspaceUiStore";

const SENSITIVE_KEYS = new Set([
  "token",
  "password",
  "passwordHash",
  "permissions",
  "jwt",
]);

/**
 * Strip any disallowed/sensitive keys and validate basic context structure.
 */
export function sanitizeRecoveryContext(raw) {
  if (!raw || typeof raw !== "object" || !raw.workspaceId) {
    return null;
  }

  const clone = JSON.parse(JSON.stringify(raw));
  for (const key of Object.keys(clone)) {
    if (SENSITIVE_KEYS.has(key)) {
      delete clone[key];
    }
  }
  return clone;
}

/**
 * Revalidate with the backend (or userId-scoped offline cache) before restoring
 * any workspace context so deleted or unauthorized workspaces are never opened.
 */
export async function verifyWorkspaceAccess(userId, workspaceId) {
  if (!userId || !workspaceId) {
    return { allowed: false, reason: "Missing session or workspace ID." };
  }

  try {
    const response = await getWorkspaceRequest(workspaceId);
    return { allowed: true, workspace: response.workspace };
  } catch (error) {
    if (!error?.response) {
      const cached = await getCachedWorkspaceById(userId, workspaceId);
      if (cached) {
        return { allowed: true, workspace: cached, offline: true };
      }
      return {
        allowed: false,
        reason: "Workspace is not cached locally while offline.",
      };
    }

    return {
      allowed: false,
      reason:
        error.response.status === 404 || error.response.status === 403
          ? "This workspace was deleted or you no longer have access."
          : "Could not verify workspace permissions.",
    };
  }
}

function selectFresherContext({
  localContext,
  localUpdatedAt,
  cloudRow,
}) {
  const cloudContext = sanitizeRecoveryContext(cloudRow?.contextData);
  const localValid = localContext && hasMeaningfulContext(localContext);
  const cloudValid = cloudContext && hasMeaningfulContext(cloudContext);

  const localTime = localValid
    ? new Date(localUpdatedAt || localContext.savedAt || 0).getTime()
    : 0;
  const cloudTime = cloudValid
    ? new Date(cloudRow?.updatedAt || cloudContext.savedAt || 0).getTime()
    : 0;

  if (cloudValid && cloudTime > localTime) {
    return {
      context: cloudContext,
      source: "cloud",
      updatedAt: cloudRow.updatedAt || cloudContext.savedAt,
      workspaceName: cloudRow.workspaceName,
      version: cloudRow.version,
    };
  }

  if (localValid) {
    return {
      context: localContext,
      source: "local",
      updatedAt: localUpdatedAt || localContext.savedAt,
    };
  }

  if (cloudValid) {
    return {
      context: cloudContext,
      source: "cloud",
      updatedAt: cloudRow.updatedAt || cloudContext.savedAt,
      workspaceName: cloudRow.workspaceName,
      version: cloudRow.version,
    };
  }

  return null;
}

/**
 * Locate the most recent meaningful recoverable session for the active user,
 * comparing local IndexedDB and PostgreSQL cloud timestamps.
 */
export async function findLatestRecoverableSession(userId) {
  if (!userId) return null;

  const latestRow = await getLatestWorkspaceContextForUser(userId);
  const localContext = sanitizeRecoveryContext(latestRow?.context);

  let cloudRow = null;
  try {
    const res = await getLatestCloudContextRequest();
    cloudRow = res?.cloudContext || null;
  } catch {
    // Offline or unreachable server: rely on local IndexedDB safely.
  }

  const chosen = selectFresherContext({
    localContext,
    localUpdatedAt: latestRow?.updatedAt,
    cloudRow,
  });

  if (!chosen) return null;

  const [workspaces, drafts] = await Promise.all([
    getCachedWorkspaces(userId),
    getLocalDrafts(userId),
  ]);

  const workspace = workspaces.find(
    (w) => w.id === chosen.context.workspaceId
  );
  const workspaceDraftCount = drafts.filter(
    (d) => d.workspaceId === chosen.context.workspaceId
  ).length;

  return {
    workspaceId: chosen.context.workspaceId,
    workspaceName:
      chosen.workspaceName || workspace?.name || "Previous Workspace",
    context: chosen.context,
    source: chosen.source,
    cloudVersion: chosen.version || null,
    unsavedDraftCount:
      workspaceDraftCount +
      (chosen.context.taskContext?.unsavedTaskDraft ? 1 : 0) +
      (chosen.source === "cloud"
        ? chosen.context.drafts?.noteDrafts?.length || 0
        : 0),
    updatedAt: chosen.updatedAt,
  };
}

/**
 * Check whether a specific workspace has a meaningful saved context waiting in
 * local IndexedDB or cloud PostgreSQL, returning whichever is newer.
 */
export async function findWorkspaceRecoverableContext(userId, workspaceId) {
  if (!userId || !workspaceId) return null;

  const rawLocal = await getWorkspaceContextLocally(userId, workspaceId);
  const localContext = sanitizeRecoveryContext(rawLocal);

  let cloudRow = null;
  try {
    const res = await getWorkspaceCloudContextRequest(workspaceId);
    cloudRow = res?.cloudContext || null;
  } catch {
    // Offline: rely on local IndexedDB only.
  }

  const chosen = selectFresherContext({
    localContext,
    localUpdatedAt: localContext?.savedAt,
    cloudRow,
  });

  return chosen?.context || null;
}

/**
 * Hydrate all relevant Zustand stores and scroll position from a validated context.
 */
export async function restoreWorkspaceContext(userId, context) {
  const sanitized = sanitizeRecoveryContext(context);
  if (!sanitized) return false;

  const { workspaceId } = sanitized;

  useWorkspaceUiStore.getState().hydrateWorkspaceUi({
    workspaceId,
    currentRoute: sanitized.navigation?.currentRoute,
    activeTab: sanitized.navigation?.activeTab,
    selectedComponentId: sanitized.selection?.selectedComponentId,
    sidebarOpen: sanitized.uiState?.sidebarOpen,
    activePanel: sanitized.uiState?.activePanel,
    scrollPosition: sanitized.uiState?.scrollPosition,
  });

  if (sanitized.preferences) {
    useTaskFilterStore
      .getState()
      .setWorkspaceFilter(workspaceId, sanitized.preferences);
  }

  if (sanitized.workflow) {
    useWorkflowStore
      .getState()
      .hydrateWorkflow(
        workspaceId,
        sanitized.workflow,
        sanitized.temporaryState
      );
  }

  useTaskStore.setState({
    selectedTaskId: sanitized.selection?.selectedTaskId || null,
    isEditingTask: Boolean(sanitized.taskContext?.isEditingTask),
    unsavedTaskDraft: sanitized.taskContext?.unsavedTaskDraft || null,
  });

  if (sanitized.taskContext?.unsavedTaskDraft && userId) {
    const draft = sanitized.taskContext.unsavedTaskDraft;
    await saveLocalDraft(userId, workspaceId, "task", draft.taskId || "new", {
      mode: draft.mode,
      taskId: draft.taskId,
      values: draft.values,
      isDirty: true,
    });
  }

  useNoteStore.setState((state) => {
    const restoredDrafts = { ...state.draftsByNoteId };
    for (const draft of sanitized.drafts?.noteDrafts || []) {
      if (draft?.noteId) {
        restoredDrafts[draft.noteId] = draft;
      }
    }
    return {
      selectedNoteId: sanitized.selection?.selectedNoteId || state.selectedNoteId,
      draftsByNoteId: restoredDrafts,
    };
  });

  if (userId) {
    for (const draft of sanitized.drafts?.noteDrafts || []) {
      if (draft?.noteId) {
        await saveLocalDraft(userId, workspaceId, "note", draft.noteId, {
          title: draft.title,
          content: draft.content,
          updatedAt: draft.updatedAt || new Date().toISOString(),
          isDirty: true,
        });
      }
    }
  }

  if (typeof window !== "undefined" && sanitized.uiState?.scrollPosition > 0) {
    setTimeout(() => {
      window.scrollTo({
        top: sanitized.uiState.scrollPosition,
        behavior: "smooth",
      });
    }, 120);
  }

  return true;
}

/**
 * Remove stored recovery context for a workspace when the user chooses Start Fresh.
 */
export async function clearRecoverableContext(userId, workspaceId) {
  if (!userId || !workspaceId) return;
  const db = getLocalDb();
  if (db) {
    await db.workspaceContexts
      .delete(makeContextKey(userId, workspaceId))
      .catch(() => {});
  }
  await deleteLocalDraft(userId, workspaceId, "task", "new");
}
