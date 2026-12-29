/**
 * PlannerAgent creates the ordered step plan and provides helper updates.
 * Structured as a standalone module so it can later be wrapped in LangGraph.
 */
export const WORKFLOW_STEP_DEFINITIONS = [
  { key: 'repo_analysis', label: 'Repository Analysis' },
  { key: 'devops_generation', label: 'DevOps Generation' },
  { key: 'validation', label: 'Validation' },
  { key: 'explanation', label: 'Explanation' },
  { key: 'waiting_for_approval', label: 'Waiting for Approval' },
];

export function createInitialPlan() {
  return WORKFLOW_STEP_DEFINITIONS.map((def) => ({
    key: def.key,
    label: def.label,
    status: 'pending',
    message: '',
    error: '',
    startedAt: null,
    completedAt: null,
  }));
}

export async function runPlannerAgent() {
  const steps = createInitialPlan();
  return {
    status: 'completed',
    message: `Planned ${steps.length} workflow steps with a human approval gate.`,
    data: { steps },
  };
}

export function markStepRunning(steps, stepKey, message = '') {
  return steps.map((step) =>
    step.key === stepKey
      ? {
          ...step,
          status: 'running',
          message,
          error: '',
          startedAt: step.startedAt || new Date(),
        }
      : step
  );
}

export function markStepCompleted(steps, stepKey, message = '') {
  return steps.map((step) =>
    step.key === stepKey
      ? {
          ...step,
          status: 'completed',
          message,
          error: '',
          completedAt: new Date(),
        }
      : step
  );
}

export function markStepFailed(steps, stepKey, errorMessage) {
  return steps.map((step) =>
    step.key === stepKey
      ? {
          ...step,
          status: 'failed',
          error: errorMessage,
          message: '',
          completedAt: new Date(),
        }
      : step
  );
}

/**
 * Marks any remaining pending steps as skipped after an earlier step fails
 * so the timeline never looks stuck or "queued" on a stopped workflow.
 */
export function markRemainingStepsSkipped(
  steps,
  reason = 'Skipped because an earlier step failed.'
) {
  return steps.map((step) =>
    step.status === 'pending'
      ? {
          ...step,
          status: 'skipped',
          message: reason,
          error: '',
          completedAt: new Date(),
        }
      : step
  );
}
