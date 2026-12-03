export const WORKFLOW_STEPS = [
  { step: 1, key: "setup", label: "Setup" },
  { step: 2, key: "components", label: "Add Component" },
  { step: 3, key: "configure", label: "Configure" },
  { step: 4, key: "values", label: "Enter Values" },
  { step: 5, key: "review", label: "Review & Save" },
];

export const COMPONENT_TYPES = [
  { value: "kpi", label: "KPI Metric Card", defaultTitle: "Sprint Velocity" },
  { value: "bar", label: "Bar Chart", defaultTitle: "Tasks by Category" },
  { value: "line", label: "Line Chart", defaultTitle: "Progress Trend" },
];

/**
 * Compute real intermediate numeric statistics from temporary workflow rows.
 */
export function computeWorkflowMetrics(rows = []) {
  const numericValues = rows
    .map((row) => Number(row?.value))
    .filter((num) => Number.isFinite(num));

  if (numericValues.length === 0) {
    return {
      count: 0,
      total: 0,
      average: 0,
      min: 0,
      max: 0,
      projectedNext: 0,
    };
  }

  const total = numericValues.reduce((sum, n) => sum + n, 0);
  const average = Number((total / numericValues.length).toFixed(2));
  const min = Math.min(...numericValues);
  const max = Math.max(...numericValues);
  const last = numericValues[numericValues.length - 1];
  const projectedNext = Number(((average + last) / 2).toFixed(2));

  return {
    count: numericValues.length,
    total: Number(total.toFixed(2)),
    average,
    min,
    max,
    projectedNext,
  };
}

export function createDefaultWorkflowState() {
  return {
    currentStep: 1,
    completedSteps: [],
    dashboardTitle: "",
    dashboardPurpose: "",
    components: [],
    selectedComponentId: null,
    temporaryInputs: [
      { id: "row-1", label: "Week 1", value: "12" },
      { id: "row-2", label: "Week 2", value: "18" },
    ],
    lastSavedAt: null,
  };
}
