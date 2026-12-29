export const ACTIVE_ANALYSIS_STATUSES = new Set(['queued', 'running']);

export function shouldPollAnalysis(status) {
  return ACTIVE_ANALYSIS_STATUSES.has(status);
}
