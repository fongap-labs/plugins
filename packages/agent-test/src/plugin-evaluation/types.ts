// Plugin Evaluator types: A/B comparison modes, plugin declarations, evaluation results.

export type PluginType =
  | "capability-add" | "capability-enhance" | "performance-optimize" | "security-protect" | "tool-extension" | "infrastructure";

export interface PluginDeclaration {
  name: string;
  version: string;
  type: PluginType;
  declaredCapabilities: string[];
  dependencies: string[];
  appliesTo: string[];
  testScenarios: string[];
  expectedChanges: string[];
  performanceBudgetMs?: number;
  securityRequirements: string[];
  uninstallRecovery: string[];
}

export type ComparisonMode =
  | "before-after"   // Agent vs Agent + Plugin
  | "version"        // Agent + Plugin v1 vs Agent + Plugin v2
  | "combination";   // Agent / A / B / A+B

export interface RunSummary {
  label: string;
  scenarioId: string;
  status: "PASS" | "FAIL" | "ERROR" | "TIMEOUT" | "SKIPPED" | "UNSUPPORTED";
  durationMs: number;
  externalModelRequests: number;
  toolExecutionCount: number;
  verdicts: Array<{ passed: boolean; detail: string }>;
}

export interface ComparisonResult {
  mode: ComparisonMode;
  baseline: RunSummary;
  candidate: RunSummary;
  delta: MetricDelta[];
  passed: boolean;
}

export interface MetricDelta {
  metric: string;
  baseline: number;
  candidate: number;
  change: number;
  percent: number;
}

export interface PluginScore {
  dimensions: Record<string, number>;
  total: number;
  vetoed: boolean;
}

export interface PluginEvaluationResult {
  plugin: PluginDeclaration;
  mode: ComparisonMode;
  comparisons: ComparisonResult[];
  score: PluginScore;
}