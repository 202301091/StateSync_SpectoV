"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, RotateCcw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
} from "@/features/tasks/task.schema";
import {
  hasActiveTaskFilters,
  TASK_SORT_FIELDS,
} from "@/features/tasks/task.filters";

const SEARCH_DEBOUNCE_MS = 200;

/**
 * Search (debounced), status/priority filter, and sort controls for workspace tasks.
 */
export function TaskToolbar({
  filters,
  totalCount,
  visibleCount,
  onChangeFilter,
  onResetFilters,
}) {
  const externalQuery = filters.searchQuery || "";
  const [searchDraft, setSearchDraft] = useState(externalQuery);
  const [prevExternalQuery, setPrevExternalQuery] = useState(externalQuery);
  const isFiltered = hasActiveTaskFilters(filters);

  if (externalQuery !== prevExternalQuery) {
    setPrevExternalQuery(externalQuery);
    setSearchDraft(externalQuery);
  }

  useEffect(() => {
    if (searchDraft === externalQuery) return undefined;
    const timer = setTimeout(() => {
      onChangeFilter({ searchQuery: searchDraft });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchDraft, externalQuery, onChangeFilter]);

  function handleClearSearch() {
    setSearchDraft("");
    onChangeFilter({ searchQuery: "" });
  }

  function handleToggleSortDirection() {
    onChangeFilter({
      sortDirection: filters.sortDirection === "asc" ? "desc" : "asc",
    });
  }

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-3">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search tasks"
            placeholder="Search tasks by title or description..."
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            className="pr-8 pl-8"
          />
          {searchDraft ? (
            <button
              type="button"
              aria-label="Clear search query"
              onClick={handleClearSearch}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:items-center">
          <select
            aria-label="Filter by status"
            value={filters.statusFilter}
            onChange={(e) => onChangeFilter({ statusFilter: e.target.value })}
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">All Statuses</option>
            {TASK_STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={filters.priorityFilter}
            onChange={(e) => onChangeFilter({ priorityFilter: e.target.value })}
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="all">All Priorities</option>
            {TASK_PRIORITIES.map((priority) => (
              <option key={priority.value} value={priority.value}>
                {priority.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <select
              aria-label="Sort field"
              value={filters.sortBy}
              onChange={(e) => onChangeFilter({ sortBy: e.target.value })}
              className="h-8 flex-1 rounded-lg border border-input bg-background px-2.5 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {TASK_SORT_FIELDS.map((option) => (
                <option key={option.value} value={option.value}>
                  Sort: {option.label}
                </option>
              ))}
            </select>

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={
                filters.sortDirection === "asc"
                  ? "Sort ascending (click for descending)"
                  : "Sort descending (click for ascending)"
              }
              title={
                filters.sortDirection === "asc" ? "Ascending" : "Descending"
              }
              onClick={handleToggleSortDirection}
            >
              {filters.sortDirection === "asc" ? (
                <ArrowUp className="h-3.5 w-3.5" />
              ) : (
                <ArrowDown className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Showing <strong className="text-foreground">{visibleCount}</strong> of{" "}
          <strong className="text-foreground">{totalCount}</strong>{" "}
          {totalCount === 1 ? "task" : "tasks"}
        </span>

        {isFiltered ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              setSearchDraft("");
              onResetFilters();
            }}
          >
            <RotateCcw className="mr-1 h-3 w-3" />
            Clear filters
          </Button>
        ) : null}
      </div>
    </div>
  );
}
