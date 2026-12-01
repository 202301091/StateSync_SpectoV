"use client";

import { ArrowRight, Clock, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function formatTimestamp(isoString) {
  if (!isoString) return "Never opened";
  return new Date(isoString).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Displays a single workspace summary card with Open, Edit, and Delete actions.
 */
export function WorkspaceCard({
  workspace,
  onOpen,
  onEdit,
  onDelete,
  isOpening = false,
}) {
  return (
    <Card className="flex flex-col justify-between transition-shadow hover:shadow-sm">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="truncate text-base">{workspace.name}</CardTitle>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`Edit ${workspace.name}`}
              onClick={() => onEdit(workspace)}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`Delete ${workspace.name}`}
              className="text-muted-foreground hover:text-destructive"
              onClick={() => onDelete(workspace)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <CardDescription className="line-clamp-2 min-h-10 text-xs">
          {workspace.description || "No description added yet."}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-0 pb-2">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <span>
            {workspace.lastOpenedAt
              ? `Opened ${formatTimestamp(workspace.lastOpenedAt)}`
              : `Updated ${formatTimestamp(workspace.updatedAt)}`}
          </span>
        </div>
      </CardContent>

      <CardFooter className="justify-end bg-muted/30 py-2.5">
        <Button
          type="button"
          size="sm"
          onClick={() => onOpen(workspace)}
          disabled={isOpening}
        >
          {isOpening ? "Opening..." : "Open Workspace"}
          <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      </CardFooter>
    </Card>
  );
}
