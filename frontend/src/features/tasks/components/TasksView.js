"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckSquare,
  FilterX,
  GitCompare,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { KanbanBoard } from "@/features/tasks/components/KanbanBoard";
import { TaskDetailPanel } from "@/features/tasks/components/TaskDetailPanel";
import { TaskFormDialog } from "@/features/tasks/components/TaskFormDialog";
import { TaskToolbar } from "@/features/tasks/components/TaskToolbar";
import {
  DEFAULT_TASK_FILTERS,
  filterAndSortTasks,
  normalizeTaskFilters,
} from "@/features/tasks/task.filters";
import { useConflictStore } from "@/store/conflictStore";
import { useTaskFilterStore } from "@/store/taskFilterStore";
import { useTaskStore } from "@/store/taskStore";
import { useWorkspaceUiStore } from "@/store/workspaceUiStore";

/**
 * Full Tasks tab view combining toolbar filters, Kanban board, create dialog,
 * and task detail drawer.
 */
export function TasksView({ workspaceId }) {
  const tasks = useTaskStore((state) => state.tasks);
  const selectedTaskId = useTaskStore((state) => state.selectedTaskId);
  const isLoading = useTaskStore((state) => state.isLoading);
  const movingTaskId = useTaskStore((state) => state.movingTaskId);
  const error = useTaskStore((state) => state.error);
  const fetchTasks = useTaskStore((state) => state.fetchTasks);
  const createTask = useTaskStore((state) => state.createTask);
  const updateTask = useTaskStore((state) => state.updateTask);
  const moveTaskStatus = useTaskStore((state) => state.moveTaskStatus);
  const deleteTask = useTaskStore((state) => state.deleteTask);
  const selectTask = useTaskStore((state) => state.selectTask);
  const setUiPanel = useWorkspaceUiStore((state) => state.setUiPanel);
  const conflicts = useConflictStore((state) => state.conflicts);
  const openConflictModal = useConflictStore(
    (state) => state.openConflictModal
  );
  const workspaceTaskConflict = conflicts.find(
    (c) => c.workspaceId === workspaceId && c.entityType === "task"
  );

  const savedFilters = useTaskFilterStore(
    (state) => state.filtersByWorkspace[workspaceId]
  );
  const setWorkspaceFilter = useTaskFilterStore(
    (state) => state.setWorkspaceFilter
  );
  const resetWorkspaceFilters = useTaskFilterStore(
    (state) => state.resetWorkspaceFilters
  );

  const filters = useMemo(
    () => normalizeTaskFilters(savedFilters || DEFAULT_TASK_FILTERS),
    [savedFilters]
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [defaultStatus, setDefaultStatus] = useState("todo");
  const unsavedTaskDraft = useTaskStore((state) => state.unsavedTaskDraft);
  const isCreateDialogOpen =
    createOpen || unsavedTaskDraft?.mode === "create";

  useEffect(() => {
    if (workspaceId) {
      fetchTasks(workspaceId);
    }
  }, [workspaceId, fetchTasks]);

  const visibleTasks = useMemo(
    () => filterAndSortTasks(tasks, filters),
    [tasks, filters]
  );

  const selectedTask = useMemo(
    () => tasks.find((task) => task.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  useEffect(() => {
    if (selectedTask) {
      setUiPanel({
        activePanel: "task-detail",
        selectedComponentId: "task-detail-panel",
      });
    } else if (isCreateDialogOpen) {
      setUiPanel({
        activePanel: "task-create",
        selectedComponentId: "task-create-dialog",
      });
    } else {
      setUiPanel({
        activePanel: null,
        selectedComponentId: "kanban-board",
      });
    }
  }, [selectedTask, isCreateDialogOpen, setUiPanel]);

  function handleAddInStatus(status) {
    setDefaultStatus(status);
    setCreateOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold">Kanban Board</h3>
          <p className="text-xs text-muted-foreground">
            Track tasks across To Do, In Progress, and Completed.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => handleAddInStatus("todo")}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          New Task
        </Button>
      </div>

      {tasks.length > 0 ? (
        <TaskToolbar
          filters={filters}
          totalCount={tasks.length}
          visibleCount={visibleTasks.length}
          onChangeFilter={(patch) => setWorkspaceFilter(workspaceId, patch)}
          onResetFilters={() => resetWorkspaceFilters(workspaceId)}
        />
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-2">
            {workspaceTaskConflict ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => openConflictModal(workspaceTaskConflict.id)}
              >
                <GitCompare className="mr-1.5 h-3.5 w-3.5" />
                Resolve
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fetchTasks(workspaceId)}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </div>
      ) : null}

      {isLoading && tasks.length === 0 ? (
        <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-border bg-card">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading tasks...</span>
          </div>
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center">
          <div className="mb-3 rounded-full bg-muted p-3 text-muted-foreground">
            <CheckSquare className="h-6 w-6" />
          </div>
          <h4 className="text-sm font-semibold">No tasks yet</h4>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Create your first task to start organizing work on the Kanban board.
          </p>
          <Button
            type="button"
            size="sm"
            className="mt-4"
            onClick={() => handleAddInStatus("todo")}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Create first task
          </Button>
        </div>
      ) : visibleTasks.length === 0 ? (
        <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card px-6 py-10 text-center">
          <div className="mb-3 rounded-full bg-muted p-3 text-muted-foreground">
            <FilterX className="h-6 w-6" />
          </div>
          <h4 className="text-sm font-semibold">No matching tasks</h4>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Try adjusting your search query or status/priority filters.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => resetWorkspaceFilters(workspaceId)}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <KanbanBoard
          tasks={visibleTasks}
          selectedTaskId={selectedTaskId}
          movingTaskId={movingTaskId}
          onSelectTask={selectTask}
          onMoveStatus={(taskId, status) =>
            moveTaskStatus(workspaceId, taskId, status)
          }
          onAddInStatus={handleAddInStatus}
        />
      )}

      <TaskFormDialog
        open={isCreateDialogOpen}
        onOpenChange={setCreateOpen}
        defaultStatus={defaultStatus}
        onCreateTask={(values) => createTask(workspaceId, values)}
      />

      <TaskDetailPanel
        key={selectedTask?.id || "none"}
        task={selectedTask}
        onClose={() => selectTask(null)}
        onUpdateTask={(taskId, values) =>
          updateTask(workspaceId, taskId, values)
        }
        onDeleteTask={(taskId) => deleteTask(workspaceId, taskId)}
      />
    </div>
  );
}
