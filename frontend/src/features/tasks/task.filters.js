export const DEFAULT_TASK_FILTERS = {
  searchQuery: "",
  statusFilter: "all",
  priorityFilter: "all",
  sortBy: "updatedAt",
  sortDirection: "desc",
};

export const TASK_SORT_FIELDS = [
  { value: "updatedAt", label: "Updated" },
  { value: "createdAt", label: "Created" },
  { value: "priority", label: "Priority" },
  { value: "title", label: "Title" },
];

const LEGACY_SORT_MAP = {
  updated_desc: { sortBy: "updatedAt", sortDirection: "desc" },
  created_desc: { sortBy: "createdAt", sortDirection: "desc" },
  priority_desc: { sortBy: "priority", sortDirection: "desc" },
  title_asc: { sortBy: "title", sortDirection: "asc" },
};

const VALID_SORT_FIELDS = new Set(TASK_SORT_FIELDS.map((f) => f.value));

const PRIORITY_WEIGHT = {
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Normalize filter/sort preferences and migrate legacy combined sort keys.
 */
export function normalizeTaskFilters(raw = {}) {
  const merged = { ...DEFAULT_TASK_FILTERS, ...(raw || {}) };

  if (LEGACY_SORT_MAP[merged.sortBy]) {
    const mapped = LEGACY_SORT_MAP[merged.sortBy];
    merged.sortBy = mapped.sortBy;
    merged.sortDirection = raw?.sortDirection || mapped.sortDirection;
  } else if (!VALID_SORT_FIELDS.has(merged.sortBy)) {
    merged.sortBy = DEFAULT_TASK_FILTERS.sortBy;
  }

  merged.sortDirection = merged.sortDirection === "asc" ? "asc" : "desc";
  return merged;
}

/**
 * Return true when any search query, filter, or non-default sort is active.
 */
export function hasActiveTaskFilters(filters = DEFAULT_TASK_FILTERS) {
  const normalized = normalizeTaskFilters(filters);
  return (
    Boolean(normalized.searchQuery?.trim()) ||
    normalized.statusFilter !== "all" ||
    normalized.priorityFilter !== "all" ||
    normalized.sortBy !== DEFAULT_TASK_FILTERS.sortBy ||
    normalized.sortDirection !== DEFAULT_TASK_FILTERS.sortDirection
  );
}

/**
 * Filter and sort workspace tasks without mutating the source array.
 */
export function filterAndSortTasks(tasks = [], filters = DEFAULT_TASK_FILTERS) {
  const normalized = normalizeTaskFilters(filters);
  const query = (normalized.searchQuery || "").trim().toLowerCase();
  const statusFilter = normalized.statusFilter || "all";
  const priorityFilter = normalized.priorityFilter || "all";
  const directionFactor = normalized.sortDirection === "asc" ? 1 : -1;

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
    let comparison = 0;

    if (normalized.sortBy === "priority") {
      comparison =
        (PRIORITY_WEIGHT[a.priority] || 0) - (PRIORITY_WEIGHT[b.priority] || 0);
      if (comparison === 0) {
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      }
    } else if (normalized.sortBy === "title") {
      comparison = (a.title || "").localeCompare(b.title || "", undefined, {
        sensitivity: "base",
      });
    } else if (normalized.sortBy === "createdAt") {
      comparison = new Date(a.createdAt) - new Date(b.createdAt);
    } else {
      comparison = new Date(a.updatedAt) - new Date(b.updatedAt);
    }

    return comparison * directionFactor;
  });
}
