"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  PRIORITY_STYLES,
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@/features/tasks/task.schema";

const STATUS_ORDER = TASK_STATUSES.map((s) => s.value);

/**
 * Single Kanban task card with priority badge, quick status move buttons,
 * and click-to-open detail panel.
 */
export function TaskCard({
  task,
  isSelected = false,
  isMoving = false,
  onSelect,
  onMoveStatus,
}) {
  const statusIndex = STATUS_ORDER.indexOf(task.status);
  const prevStatus = statusIndex > 0 ? STATUS_ORDER[statusIndex - 1] : null;
  const nextStatus =
    statusIndex < STATUS_ORDER.length - 1 ? STATUS_ORDER[statusIndex + 1] : null;

  const priorityLabel =
    TASK_PRIORITIES.find((p) => p.value === task.priority)?.label || "Medium";

  return (
    <Card
      size="sm"
      className={cn(
        "cursor-pointer transition-all hover:shadow-sm",
        isSelected ? "ring-2 ring-primary" : ""
      )}
      onClick={() => onSelect(task.id)}
    >
      <CardHeader className="pb-1">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="line-clamp-2 text-sm font-medium">
            {task.title}
          </CardTitle>
          <span
            className={cn(
              "shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium",
              PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.medium
            )}
          >
            {priorityLabel}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {task.description ? (
          <p className="line-clamp-2 text-xs text-muted-foreground">
            {task.description}
          </p>
        ) : null}

        <div
          className="flex items-center justify-between gap-1 border-t border-border/60 pt-2"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={!prevStatus || isMoving}
            aria-label={`Move ${task.title} left`}
            onClick={() => prevStatus && onMoveStatus(task.id, prevStatus)}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </Button>

          <span className="text-[11px] text-muted-foreground">
            {isMoving ? "Moving..." : "Click card to edit"}
          </span>

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={!nextStatus || isMoving}
            aria-label={`Move ${task.title} right`}
            onClick={() => nextStatus && onMoveStatus(task.id, nextStatus)}
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
