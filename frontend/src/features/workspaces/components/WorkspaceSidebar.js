"use client";

import Link from "next/link";
import {
  CheckSquare,
  FileText,
  FolderKanban,
  History,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useWorkspaceUiStore } from "@/store/workspaceUiStore";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "tasks", label: "Tasks", icon: CheckSquare },
  { id: "notes", label: "Notes", icon: FileText },
  { id: "builder", label: "Builder", icon: Layers },
  { id: "snapshots", label: "Snapshots", icon: History },
];

/**
 * Collapsible workspace sidebar with section navigation and workspace switcher.
 */
export function WorkspaceSidebar({
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  onSelectTab,
}) {
  const activeTab = useWorkspaceUiStore((state) => state.activeTab);
  const isSidebarCollapsed = useWorkspaceUiStore(
    (state) => state.isSidebarCollapsed
  );
  const isMobileSidebarOpen = useWorkspaceUiStore(
    (state) => state.isMobileSidebarOpen
  );
  const toggleSidebar = useWorkspaceUiStore((state) => state.toggleSidebar);
  const setMobileSidebarOpen = useWorkspaceUiStore(
    (state) => state.setMobileSidebarOpen
  );

  function handleTabClick(tabId) {
    onSelectTab(tabId);
    setMobileSidebarOpen(false);
  }

  function handleWorkspaceClick(workspaceId) {
    if (workspaceId !== activeWorkspaceId) {
      onSelectWorkspace(workspaceId);
    }
    setMobileSidebarOpen(false);
  }

  const sidebarBody = (collapsed) => (
    <div className="flex h-full flex-col justify-between bg-sidebar text-sidebar-foreground">
      <div className="space-y-6 p-3">
        <div className="flex items-center justify-between">
          {!collapsed ? (
            <span className="px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Workspace
            </span>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={toggleSidebar}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav aria-label="Workspace sections" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabClick(item.id)}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                  collapsed ? "justify-center" : "justify-start",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed ? <span>{item.label}</span> : null}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-sidebar-border pt-4">
          {!collapsed ? (
            <p className="px-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Switch Workspace
            </p>
          ) : null}

          <div className="max-h-64 space-y-1 overflow-y-auto">
            {workspaces.map((ws) => {
              const isCurrent = ws.id === activeWorkspaceId;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => handleWorkspaceClick(ws.id)}
                  title={collapsed ? ws.name : undefined}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
                    collapsed ? "justify-center" : "justify-start",
                    isCurrent
                      ? "bg-primary/10 font-medium text-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
                  )}
                >
                  <FolderKanban className="h-4 w-4 shrink-0" />
                  {!collapsed ? (
                    <span className="truncate">{ws.name}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="border-t border-sidebar-border p-3">
        <Link
          href="/dashboard"
          title={collapsed ? "All Workspaces" : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            collapsed ? "justify-center" : "justify-start"
          )}
        >
          <LayoutDashboard className="h-4 w-4 shrink-0" />
          {!collapsed ? <span>All Workspaces</span> : null}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "hidden shrink-0 border-r border-sidebar-border transition-all duration-200 lg:block",
          isSidebarCollapsed ? "w-16" : "w-64"
        )}
      >
        {sidebarBody(isSidebarCollapsed)}
      </aside>

      {isMobileSidebarOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close sidebar overlay"
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 border-r border-sidebar-border bg-sidebar shadow-lg">
            {sidebarBody(false)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
