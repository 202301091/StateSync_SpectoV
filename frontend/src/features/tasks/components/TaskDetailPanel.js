"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, GitCompare, Loader2, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage } from "@/lib/api";
import { useConflictStore } from "@/store/conflictStore";
import { useTaskStore } from "@/store/taskStore";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  taskSchema,
} from "@/features/tasks/task.schema";

/**
 * Slide-over detail drawer for inspecting, editing, and deleting a selected task.
 */
export function TaskDetailPanel({
  task,
  onClose,
  onUpdateTask,
  onDeleteTask,
}) {
  const [serverError, setServerError] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const setTaskDraftState = useTaskStore((state) => state.setTaskDraftState);
  const clearTaskDraftState = useTaskStore((state) => state.clearTaskDraftState);
  const unsavedTaskDraft = useTaskStore((state) => state.unsavedTaskDraft);
  const conflicts = useConflictStore((state) => state.conflicts);
  const openConflictModal = useConflictStore(
    (state) => state.openConflictModal
  );
  const taskConflict = task
    ? conflicts.find((c) => c.entityType === "task" && c.entityId === task.id)
    : null;

  const restoredEditValues =
    task &&
    unsavedTaskDraft?.mode === "edit" &&
    unsavedTaskDraft?.taskId === task.id
      ? unsavedTaskDraft.values
      : null;

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: restoredEditValues?.title ?? task?.title ?? "",
      description: restoredEditValues?.description ?? task?.description ?? "",
      status: restoredEditValues?.status ?? task?.status ?? "todo",
      priority: restoredEditValues?.priority ?? task?.priority ?? "medium",
    },
  });

  useEffect(() => {
    if (task) {
      const draft = useTaskStore.getState().unsavedTaskDraft;
      const values =
        draft?.mode === "edit" && draft?.taskId === task.id
          ? draft.values
          : {
              title: task.title,
              description: task.description || "",
              status: task.status,
              priority: task.priority,
            };
      reset(values);
    }
  }, [task, reset]);

  if (!task) return null;

  function handleFormChange() {
    const values = getValues();
    const changed =
      values.title !== task.title ||
      (values.description || "") !== (task.description || "") ||
      values.status !== task.status ||
      values.priority !== task.priority;

    if (changed) {
      setTaskDraftState({
        isEditingTask: true,
        unsavedTaskDraft: {
          mode: "edit",
          taskId: task.id,
          values,
          isDirty: true,
        },
      });
    } else {
      clearTaskDraftState();
    }
  }

  function handleClose() {
    setServerError("");
    setConfirmingDelete(false);
    clearTaskDraftState();
    onClose();
  }

  async function onSubmit(values) {
    setServerError("");
    try {
      const updated = await onUpdateTask(task.id, values);
      if (!updated) {
        const latestConflict = useConflictStore
          .getState()
          .conflicts.find(
            (c) => c.entityType === "task" && c.entityId === task.id
          );
        if (latestConflict) {
          setServerError(
            latestConflict.message || "Sync conflict detected on this task."
          );
          return;
        }
      }
      reset(values);
      clearTaskDraftState();
    } catch (error) {
      setServerError(getApiErrorMessage(error, "Could not update task."));
    }
  }

  async function handleDelete() {
    setServerError("");
    setIsDeleting(true);
    try {
      await onDeleteTask(task.id);
      handleClose();
    } catch (error) {
      setServerError(getApiErrorMessage(error, "Could not delete task."));
      setIsDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close task details"
        className="fixed inset-0 bg-black/40"
        onClick={handleClose}
      />

      <aside
        aria-label="Task details"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-border bg-card shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase">
              Task Details
            </p>
            <h3 className="line-clamp-1 text-base font-semibold">
              {task.title}
            </h3>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Close panel"
            onClick={handleClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          onChange={handleFormChange}
          className="flex flex-1 flex-col justify-between overflow-y-auto p-5"
          noValidate
        >
          <div className="space-y-4">
            {serverError || taskConflict ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {serverError ||
                      taskConflict?.message ||
                      "Sync conflict detected on this task."}
                  </span>
                </div>
                {taskConflict ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    onClick={() => openConflictModal(taskConflict.id)}
                  >
                    <GitCompare className="mr-1 h-3 w-3" />
                    Resolve
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="detail-task-title">Title</Label>
              <Input
                id="detail-task-title"
                aria-invalid={Boolean(errors.title)}
                {...register("title")}
              />
              {errors.title ? (
                <p className="text-xs text-destructive">{errors.title.message}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="detail-task-status">Status</Label>
                <select
                  id="detail-task-status"
                  className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  {...register("status")}
                >
                  {TASK_STATUSES.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="detail-task-priority">Priority</Label>
                <select
                  id="detail-task-priority"
                  className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  {...register("priority")}
                >
                  {TASK_PRIORITIES.map((priority) => (
                    <option key={priority.value} value={priority.value}>
                      {priority.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="detail-task-description">Description</Label>
              <Textarea
                id="detail-task-description"
                className="min-h-32"
                placeholder="Write task details or notes..."
                aria-invalid={Boolean(errors.description)}
                {...register("description")}
              />
              {errors.description ? (
                <p className="text-xs text-destructive">
                  {errors.description.message}
                </p>
              ) : null}
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              <p>
                Created:{" "}
                <span className="text-foreground">
                  {new Date(task.createdAt).toLocaleString()}
                </span>
              </p>
              <p className="mt-1">
                Updated:{" "}
                <span className="text-foreground">
                  {new Date(task.updatedAt).toLocaleString()}
                </span>
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
            {!confirmingDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setConfirmingDelete(true)}
                disabled={isSubmitting || isDeleting}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Delete
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? "Deleting..." : "Confirm delete"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
              </div>
            )}

            <div className="flex items-center gap-2">
              {taskConflict ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => openConflictModal(taskConflict.id)}
                >
                  <GitCompare className="mr-1.5 h-3.5 w-3.5" />
                  Resolve
                </Button>
              ) : null}
              <Button
                type="submit"
                disabled={isSubmitting || (!isDirty && !restoredEditValues)}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
            </div>
          </div>
        </form>
      </aside>
    </div>
  );
}
