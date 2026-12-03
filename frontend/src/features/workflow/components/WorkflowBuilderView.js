"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Gauge,
  LineChart,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  COMPONENT_TYPES,
  computeWorkflowMetrics,
  createDefaultWorkflowState,
  WORKFLOW_STEPS,
} from "@/features/workflow/workflowHelpers";
import { useNoteStore } from "@/store/noteStore";
import { useWorkflowStore } from "@/store/workflowStore";

const DEFAULT_WORKFLOW = createDefaultWorkflowState();

/**
 * Multi-step Dashboard Builder workflow demonstrating StateSync's capture and
 * restoration of workflow stage, selected component, config, and live calculations.
 */
export function WorkflowBuilderView({ workspaceId }) {
  const workflow = useWorkflowStore(
    (state) => state.workflowsByWorkspace[workspaceId] || DEFAULT_WORKFLOW
  );
  const updateWorkflowField = useWorkflowStore(
    (state) => state.updateWorkflowField
  );
  const setWorkflowStep = useWorkflowStore((state) => state.setWorkflowStep);
  const completeAndAdvanceStep = useWorkflowStore(
    (state) => state.completeAndAdvanceStep
  );
  const addComponent = useWorkflowStore((state) => state.addComponent);
  const selectComponent = useWorkflowStore((state) => state.selectComponent);
  const updateSelectedComponent = useWorkflowStore(
    (state) => state.updateSelectedComponent
  );
  const addInputRow = useWorkflowStore((state) => state.addInputRow);
  const updateInputRow = useWorkflowStore((state) => state.updateInputRow);
  const removeInputRow = useWorkflowStore((state) => state.removeInputRow);
  const markWorkflowSaved = useWorkflowStore(
    (state) => state.markWorkflowSaved
  );
  const resetWorkspaceWorkflow = useWorkflowStore(
    (state) => state.resetWorkspaceWorkflow
  );

  const createNote = useNoteStore((state) => state.createNote);
  const [isSavingSummary, setIsSavingSummary] = useState(false);

  const selectedComponent =
    workflow.components.find((c) => c.id === workflow.selectedComponentId) ||
    null;
  const metrics = computeWorkflowMetrics(workflow.temporaryInputs);
  const maxBarValue = Math.max(metrics.max, 1);

  async function handleSaveWorkflow() {
    setIsSavingSummary(true);
    try {
      const summaryLines = [
        `Dashboard: ${workflow.dashboardTitle || "Untitled Dashboard"}`,
        workflow.dashboardPurpose ? `Purpose: ${workflow.dashboardPurpose}` : "",
        `Components (${workflow.components.length}): ${workflow.components
          .map((c) => `${c.title} (${c.type}: ${c.xAxis} vs ${c.yAxis})`)
          .join(", ") || "None"}`,
        `Metrics -> Total: ${metrics.total}, Avg: ${metrics.average}, Min: ${metrics.min}, Max: ${metrics.max}, Projected Next: ${metrics.projectedNext}`,
      ]
        .filter(Boolean)
        .join("\n");

      await createNote(workspaceId, {
        title: `Workflow Summary: ${workflow.dashboardTitle || "Dashboard"}`,
        content: summaryLines,
      });
      markWorkflowSaved(workspaceId);
    } finally {
      setIsSavingSummary(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold">
            Dashboard &amp; Metric Builder Workflow
          </h3>
          <p className="text-xs text-muted-foreground">
            Stop at any step, refresh, or leave — StateSync preserves your stage,
            selected widget, configuration, and live calculations.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => resetWorkspaceWorkflow(workspaceId)}
        >
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
          Reset workflow
        </Button>
      </div>

      {/* Stepper */}
      <nav aria-label="Workflow steps" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {WORKFLOW_STEPS.map((item) => {
          const isCurrent = workflow.currentStep === item.step;
          const isCompleted = workflow.completedSteps.includes(item.step);
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => setWorkflowStep(workspaceId, item.step)}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors",
                isCurrent
                  ? "border-primary bg-primary/10 font-semibold text-foreground"
                  : isCompleted
                  ? "border-emerald-500/30 bg-emerald-500/5 text-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted/50"
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px]",
                  isCurrent
                    ? "bg-primary text-primary-foreground"
                    : isCompleted
                    ? "bg-emerald-600 text-white"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {isCompleted && !isCurrent ? (
                  <Check className="h-3 w-3" />
                ) : (
                  item.step
                )}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Step 1 */}
      {workflow.currentStep === 1 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Step 1: Dashboard Setup</CardTitle>
            <CardDescription>
              Define what you are building in this workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wf-title">Dashboard Title</Label>
              <Input
                id="wf-title"
                value={workflow.dashboardTitle}
                onChange={(e) =>
                  updateWorkflowField(workspaceId, {
                    dashboardTitle: e.target.value,
                  })
                }
                placeholder="e.g. Q4 Sprint Performance"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="wf-purpose">Objective / Notes</Label>
              <Textarea
                id="wf-purpose"
                value={workflow.dashboardPurpose}
                onChange={(e) =>
                  updateWorkflowField(workspaceId, {
                    dashboardPurpose: e.target.value,
                  })
                }
                placeholder="Describe the goal of this workflow..."
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={() => completeAndAdvanceStep(workspaceId, 1)}
              >
                Next: Add Component
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Step 2 */}
      {workflow.currentStep === 2 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Step 2: Add &amp; Select Component
            </CardTitle>
            <CardDescription>
              Add widgets and select the one you want to configure.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addComponent(workspaceId, "kpi")}
              >
                <Gauge className="mr-1.5 h-3.5 w-3.5" />
                Add KPI Card
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addComponent(workspaceId, "bar")}
              >
                <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
                Add Bar Chart
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addComponent(workspaceId, "line")}
              >
                <LineChart className="mr-1.5 h-3.5 w-3.5" />
                Add Line Chart
              </Button>
            </div>

            {workflow.components.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                No components added yet. Click one of the buttons above to add a
                component.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {workflow.components.map((comp) => {
                  const isSelected = comp.id === workflow.selectedComponentId;
                  return (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => selectComponent(workspaceId, comp.id)}
                      className={cn(
                        "rounded-lg border p-3 text-left transition-all",
                        isSelected
                          ? "border-primary bg-primary/5 ring-2 ring-primary/30"
                          : "border-border bg-background hover:bg-muted/40"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{comp.title}</span>
                        <span className="rounded bg-muted px-2 py-0.5 text-[11px] uppercase text-muted-foreground">
                          {comp.type}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Axes: {comp.xAxis} × {comp.yAxis}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setWorkflowStep(workspaceId, 1)}
              >
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                Back
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => completeAndAdvanceStep(workspaceId, 2)}
                disabled={workflow.components.length === 0}
              >
                Next: Configure Component
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Step 3 */}
      {workflow.currentStep === 3 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Step 3: Configure Selected Component
            </CardTitle>
            <CardDescription>
              Customize the selected widget properties. Any half-finished edits
              are preserved locally for recovery.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!selectedComponent ? (
              <p className="text-xs text-muted-foreground">
                Go back to Step 2 and select or add a component first.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="comp-title">Widget Title</Label>
                  <Input
                    id="comp-title"
                    value={selectedComponent.title}
                    onChange={(e) =>
                      updateSelectedComponent(workspaceId, {
                        title: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="comp-type">Visualization Type</Label>
                  <select
                    id="comp-type"
                    value={selectedComponent.type}
                    onChange={(e) =>
                      updateSelectedComponent(workspaceId, {
                        type: e.target.value,
                      })
                    }
                    className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {COMPONENT_TYPES.map((typeOption) => (
                      <option key={typeOption.value} value={typeOption.value}>
                        {typeOption.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="comp-x">X-Axis / Dimension</Label>
                  <Input
                    id="comp-x"
                    value={selectedComponent.xAxis}
                    onChange={(e) =>
                      updateSelectedComponent(workspaceId, {
                        xAxis: e.target.value,
                      })
                    }
                    placeholder="e.g. Month"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="comp-y">Y-Axis / Metric</Label>
                  <Input
                    id="comp-y"
                    value={selectedComponent.yAxis}
                    onChange={(e) =>
                      updateSelectedComponent(workspaceId, {
                        yAxis: e.target.value,
                      })
                    }
                    placeholder="e.g. Revenue"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setWorkflowStep(workspaceId, 2)}
              >
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                Back
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => completeAndAdvanceStep(workspaceId, 3)}
                disabled={!selectedComponent}
              >
                Next: Enter Values
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Step 4 */}
      {workflow.currentStep === 4 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Step 4: Enter Values &amp; Live Calculations
            </CardTitle>
            <CardDescription>
              Temporary inputs and intermediate calculations are captured in
              StateSync context before saving.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              {workflow.temporaryInputs.map((row) => (
                <div key={row.id} className="flex items-center gap-2">
                  <Input
                    aria-label="Series label"
                    value={row.label}
                    onChange={(e) =>
                      updateInputRow(workspaceId, row.id, {
                        label: e.target.value,
                      })
                    }
                    placeholder="Label"
                  />
                  <Input
                    aria-label="Numeric value"
                    type="number"
                    value={row.value}
                    onChange={(e) =>
                      updateInputRow(workspaceId, row.id, {
                        value: e.target.value,
                      })
                    }
                    className="w-32"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Remove row"
                    onClick={() => removeInputRow(workspaceId, row.id)}
                    disabled={workflow.temporaryInputs.length <= 1}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => addInputRow(workspaceId)}
              >
                <Plus className="mr-1 h-3 w-3" />
                Add data row
              </Button>
            </div>

            {/* Live temporary calculations */}
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-5">
              <div>
                <p className="text-[11px] text-muted-foreground">Count</p>
                <p className="text-sm font-semibold">{metrics.count}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Total</p>
                <p className="text-sm font-semibold">{metrics.total}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Average</p>
                <p className="text-sm font-semibold">{metrics.average}</p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Min / Max</p>
                <p className="text-sm font-semibold">
                  {metrics.min} / {metrics.max}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Projected Next</p>
                <p className="text-sm font-semibold">{metrics.projectedNext}</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setWorkflowStep(workspaceId, 3)}
              >
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                Back
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => completeAndAdvanceStep(workspaceId, 4)}
              >
                Next: Review &amp; Save
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Step 5 */}
      {workflow.currentStep === 5 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Step 5: Review &amp; Save Summary
            </CardTitle>
            <CardDescription>
              Verify your configured widget and calculated metrics, then save a
              summary note to this workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/20 p-4 text-sm space-y-2">
              <p>
                <span className="text-muted-foreground">Dashboard:</span>{" "}
                <strong>
                  {workflow.dashboardTitle || "Untitled Dashboard"}
                </strong>
              </p>
              <p>
                <span className="text-muted-foreground">Selected Widget:</span>{" "}
                <strong>
                  {selectedComponent
                    ? `${selectedComponent.title} (${selectedComponent.type})`
                    : "None"}
                </strong>
              </p>
              <p>
                <span className="text-muted-foreground">Calculated Total / Avg:</span>{" "}
                <strong>
                  {metrics.total} / {metrics.average} (Projected Next:{" "}
                  {metrics.projectedNext})
                </strong>
              </p>

              <div className="space-y-1.5 pt-2">
                {workflow.temporaryInputs.map((row) => {
                  const val = Number(row.value) || 0;
                  const pct = Math.max(
                    4,
                    Math.min(100, Math.round((val / maxBarValue) * 100))
                  );
                  return (
                    <div key={row.id} className="space-y-0.5 text-xs">
                      <div className="flex justify-between">
                        <span>{row.label}</span>
                        <span className="font-medium">{val}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted">
                        <div
                          className="h-2 rounded-full bg-primary transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {workflow.lastSavedAt ? (
              <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Saved workflow summary note at{" "}
                  {new Date(workflow.lastSavedAt).toLocaleTimeString()}
                </span>
              </div>
            ) : null}

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setWorkflowStep(workspaceId, 4)}
              >
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                Back
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveWorkflow}
                disabled={isSavingSummary}
              >
                {isSavingSummary ? "Saving summary..." : "Complete & Save Summary"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
