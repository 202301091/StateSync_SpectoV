"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TASK_STATUSES } from "@/features/tasks/task.schema";
import { TaskCard } from "@/features/tasks/components/TaskCard";

/**
 * Three-column Kanban board grouping tasks into To Do, In Progress, and Completed.
 */
export function KanbanBoard({
  tasks,
  selectedTaskId,
  movingTaskId,
  onSelectTask,
  onMoveStatus,
  onAddInStatus,
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {TASK_STATUSES.map((column) => {
        const columnTasks = tasks.filter((task) => task.status === column.value);

        return (
          <section
            key={column.value}
            aria-label={`${column.label} column`}
            className="flex min-h-72 flex-col rounded-xl border border-border bg-muted/30 p-3"
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">
                  {column.label}
                </h3>
                <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-muted-foreground ring-1 ring-border">
                  {columnTasks.length}
                </span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Add task to ${column.label}`}
                onClick={() => onAddInStatus(column.value)}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>

            {columnTasks.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border/80 bg-background/40 p-4 text-center text-xs text-muted-foreground">
                No tasks in {column.label}
              </div>
            ) : (
              <div className="space-y-2.5">
                {columnTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    isSelected={selectedTaskId === task.id}
                    isMoving={movingTaskId === task.id}
                    onSelect={onSelectTask}
                    onMoveStatus={onMoveStatus}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
