export const DEFAULT_TASK_FILTERS = {
  searchQuery: "",
  statusFilter: "all",
  priorityFilter: "all",
  sortBy: "updated_desc",
};

export const TASK_SORT_OPTIONS = [
  { value: "updated_desc", label: "Recently updated" },
  { value: "created_desc", label: "Newest created" },
  { value: "priority_desc", label: "Highest priority" },
  { value: "title_asc", label: "Title (A-Z)" },
];

const PRIORITY_WEIGHT = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Return true when any search query, filter, or non-default sort is active.
 */
export function hasActiveTaskFilters(filters = DEFAULT_TASK_FILTERS) {
  return (
    Boolean(filters.searchQuery?.trim()) ||
    filters.statusFilter !== "all" ||
    filters.priorityFilter !== "all" ||
    filters.sortBy !== DEFAULT_TASK_FILTERS.sortBy
  );
}

/**
 * Filter and sort workspace tasks without mutating the source array.
 */
export function filterAndSortTasks(tasks = [], filters = DEFAULT_TASK_FILTERS) {
  const query = (filters.searchQuery || "").trim().toLowerCase();
  const statusFilter = filters.statusFilter || "all";
  const priorityFilter = filters.priorityFilter || "all";
  const sortBy = filters.sortBy || DEFAULT_TASK_FILTERS.sortBy;

  const filtered = tasks.filter((task) => {
    if (statusFilter !== "all" && task.status !== statusFilter) {
      return false;
    }
    if (priorityFilter !== "all" && task.priority !== priorityFilter) {
      return false;
    }
    if (query) {
      const titleMatch = (task.title || "").toLowerCase().includes(query);
      const descMatch = (task.description || "").toLowerCase().includes(query);
      if (!titleMatch && !descMatch) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === "priority_desc") {
      const diff =
        (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
      if (diff !== 0) return diff;
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    }

    if (sortBy === "title_asc") {
      return (a.title || "").localeCompare(b.title || "", undefined, {
        sensitivity: "base",
      });
    }

    if (sortBy === "created_desc") {
      return new Date(b.createdAt) - new Date(a.createdAt);
    }

    return new Date(b.updatedAt) - new Date(a.updatedAt);
  });
}
