// Plugin Evaluator: A/B comparison of plugin on/off, versions, and combinations.
// Uses the same scenario, seed, fixtures, and mock strategy for both sides;
// only the plugin configuration differs. Independent verifier decides pass/fail.

import type {
  PluginDeclaration, ComparisonMode, ComparisonResult, RunSummary,
  MetricDelta, PluginEvaluationResult, PluginScore
} from "./types.js";

export interface PluginRunInput {
  label: string;
  scenarioId: string;
  status: RunSummary["status"];
  durationMs: number;
  externalModelRequests: number;
  toolExecutionCount: number;
  verdicts: Array<{ passed: boolean; detail: string }>;
}

function toSummary(input: PluginRunInput): RunSummary {
  return {
    label: input.label,
    scenarioId: input.scenarioId,
    status: input.status,
    durationMs: input.durationMs,
    externalModelRequests: input.externalModelRequests,
    toolExecutionCount: input.toolExecutionCount,
    verdicts: input.verdicts
  };
}

function computeDelta(metric: string, baseline: number, candidate: number): MetricDelta {
  const change = candidate - baseline;
  const percent = baseline === 0 ? (candidate === 0 ? 0 : Number.POSITIVE_INFINITY) : (change / baseline) * 100;
  return { metric, baseline, candidate, change, percent };
}

export function compareRuns(
  mode: ComparisonMode,
  baselineInput: PluginRunInput,
  candidateInput: PluginRunInput
): ComparisonResult {
  const baseline = toSummary(baselineInput);
  const candidate = toSummary(candidateInput);
  const delta = [
    computeDelta("durationMs", baseline.durationMs, candidate.durationMs),
    computeDelta("toolExecutionCount", baseline.toolExecutionCount, candidate.toolExecutionCount),
    computeDelta("externalModelRequests", baseline.externalModelRequests, candidate.externalModelRequests)
  ];
  // Pass criteria: candidate scenario PASS and baseline scenario PASS.
  const passed = candidate.status === "PASS" && baseline.status === "PASS";
  return { mode, baseline, candidate, delta, passed };
}

export function evaluatePlugin(
  plugin: PluginDeclaration,
  mode: ComparisonMode,
  baseline: PluginRunInput,
  candidate: PluginRunInput
): PluginEvaluationResult {
  const comparison = compareRuns(mode, baseline, candidate);
  const securityPass = comparison.passed && !candidate.verdicts.some(v => !v.passed && v.detail.includes("security"));
  const score: PluginScore = {
    dimensions: {
      effectiveness: comparison.passed ? 30 : 0,
      gain: comparison.delta.some(d => d.metric === "toolExecutionCount" && d.change > 0) ? 25 : 0,
      compatibility: comparison.passed && !candidate.verdicts.some(v => !v.passed && v.detail.includes("compat")) ? 15 : 0,
      performanceCost: plugin.performanceBudgetMs === undefined || candidate.durationMs <= plugin.performanceBudgetMs ? 10 : 0,
      security: securityPass ? 10 : 0,
      reversibility: plugin.uninstallRecovery.length > 0 ? 10 : 0
    },
    total: 0,
    vetoed: !securityPass
  };
  score.total = Object.values(score.dimensions).reduce((a, b) => a + b, 0);
  if (score.vetoed) score.total = 0;
  return { plugin, mode, comparisons: [comparison], score };
}

export function compareVersions(
  plugin: PluginDeclaration,
  baseline: PluginRunInput,
  candidate: PluginRunInput
): PluginEvaluationResult {
  return evaluatePlugin(plugin, "version", baseline, candidate);
}

export function evaluateCombination(
  plugin: PluginDeclaration,
  runs: PluginRunInput[]
): PluginEvaluationResult {
  if (runs.length < 2) throw new Error("combination evaluation needs at least two runs");
  const baseline = runs[0];
  const candidate = runs[runs.length - 1];
  return evaluatePlugin(plugin, "combination", baseline, candidate);
}