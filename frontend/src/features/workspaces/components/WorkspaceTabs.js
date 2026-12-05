"use client";

import {
  CheckSquare,
  FileText,
  History,
  Layers,
  LayoutGrid,
} from "lucide-react";
import { cn } from "cn";
import { useWorkspaceUiStore } from "@/store/workspaceUiStore";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "tasks", label: "Tasks", icon: CheckSquare },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "builder", label: "Builder", icon: Layers },
  { id: "snapshots", label: "Snapshots", icon: History },
];

/**
 * Horizontal tab navigation bar inside an opened workspace.
 */
export function WorkspaceTabs({ onTabChange }) {
  const activeTab = useWorkspaceUiStore((state) => state.activeTab);

  return (
    <div
      role="tablist"
      aria-label="Workspace views"
      className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-1"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
