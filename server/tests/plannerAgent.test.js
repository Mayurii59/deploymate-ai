import { describe, expect, it } from 'vitest';
import {
  createInitialPlan,
  markRemainingStepsSkipped,
  markStepFailed,
} from '../src/agents/plannerAgent.js';

describe('plannerAgent failure handling', () => {
  it('marks all remaining pending steps as skipped after a failure', () => {
    let steps = createInitialPlan();
    steps = markStepFailed(steps, 'repo_analysis', 'Library repository is not deployable.');
    steps = markRemainingStepsSkipped(steps, 'Skipped because Repository Analysis failed.');

    expect(steps[0].status).toBe('failed');
    expect(steps[0].error).toBe('Library repository is not deployable.');

    for (const step of steps.slice(1)) {
      expect(step.status).toBe('skipped');
      expect(step.message).toBe('Skipped because Repository Analysis failed.');
      expect(step.completedAt).toBeInstanceOf(Date);
    }
  });
});
