"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage } from "@/lib/api";
import { useTaskStore } from "@/store/taskStore";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  taskSchema,
} from "@/features/tasks/task.schema";

/**
 * Modal form for creating a new task with status and priority selection.
 */
export function TaskFormDialog({
  open,
  onOpenChange,
  defaultStatus = "todo",
  onCreateTask,
}) {
  const [serverError, setServerError] = useState("");
  const setTaskDraftState = useTaskStore((state) => state.setTaskDraftState);
  const clearTaskDraftState = useTaskStore((state) => state.clearTaskDraftState);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      description: "",
      status: defaultStatus,
      priority: "medium",
    },
  });

  useEffect(() => {
    if (open) {
      const draft = useTaskStore.getState().unsavedTaskDraft;
      if (draft?.mode === "create" && draft.values) {
        reset({
          title: draft.values.title || "",
          description: draft.values.description || "",
          status: draft.values.status || defaultStatus,
          priority: draft.values.priority || "medium",
        });
      } else {
        reset({
          title: "",
          description: "",
          status: defaultStatus,
          priority: "medium",
        });
      }
    }
  }, [open, defaultStatus, reset]);

  function handleFormChange() {
    const values = getValues();
    const hasContent = Boolean(
      values.title?.trim() || values.description?.trim()
    );
    if (hasContent) {
      setTaskDraftState({
        isEditingTask: true,
        unsavedTaskDraft: {
          mode: "create",
          taskId: null,
          values,
          isDirty: true,
        },
      });
    } else {
      clearTaskDraftState();
    }
  }

  function handleDialogOpenChange(nextOpen) {
    setServerError("");
    if (!nextOpen) {
      clearTaskDraftState();
    }
    onOpenChange(nextOpen);
  }

  async function onSubmit(values) {
    setServerError("");
    try {
      await onCreateTask(values);
      clearTaskDraftState();
      onOpenChange(false);
    } catch (error) {
      setServerError(getApiErrorMessage(error, "Could not create task."));
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create task</DialogTitle>
          <DialogDescription>
            Add a task to track work inside this workspace.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          onChange={handleFormChange}
          className="mt-4 space-y-4"
          noValidate
        >
          {serverError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              placeholder="e.g. Build Kanban status column"
              aria-invalid={Boolean(errors.title)}
              {...register("title")}
            />
            {errors.title ? (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-description">Description (optional)</Label>
            <Textarea
              id="task-description"
              placeholder="Add acceptance criteria or context..."
              aria-invalid={Boolean(errors.description)}
              {...register("description")}
            />
            {errors.description ? (
              <p className="text-xs text-destructive">
                {errors.description.message}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-status">Status</Label>
              <select
                id="task-status"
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
              <Label htmlFor="task-priority">Priority</Label>
              <select
                id="task-priority"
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

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create task"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
