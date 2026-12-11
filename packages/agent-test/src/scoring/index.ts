// Score weights.

export interface ScoreWeights {
  [dimension: string]: number;
}

export const AGENT_SCORE_VERSION = "1.0";
export const PLUGIN_SCORE_VERSION = "1.0";

export const DEFAULT_AGENT_WEIGHTS: ScoreWeights = {
  "runtimeCore": 15,
  "taskManagement": 10,
  "contextManagement": 10,
  "sessionAndMemory": 10,
  "toolsAndMcp": 10,
  "pluginSystem": 10,
  "errorRecovery": 10,
  "securityPrivacy": 10,
  "performanceResources": 10,
  "modelProtocol": 5
};

export const DEFAULT_PLUGIN_WEIGHTS: ScoreWeights = {
  "effectiveness": 30,
  "gain": 25,
  "compatibility": 15,
  "performanceCost": 10,
  "security": 10,
  "reversibility": 10
};

export interface ScoreConfig {
  agent: ScoreWeights;
  plugin: ScoreWeights;
  securityVeto: boolean;
}

export function computeAgentScore(
  dimensionScores: Record<string, number>,
  weights: ScoreWeights = DEFAULT_AGENT_WEIGHTS
): { dimensions: Record<string, number>; total: number } {
  const dimensions: Record<string, number> = {};
  let total = 0;
  for (const [dim, weight] of Object.entries(weights)) {
    const score = Math.min(100, Math.max(0, dimensionScores[dim] ?? 0));
    dimensions[dim] = score;
    total += score * (weight / 100);
  }
  return { dimensions, total: Math.round(total * 100) / 100 };
}

export function computePluginScore(
  dimensionScores: Record<string, number>,
  weights: ScoreWeights = DEFAULT_PLUGIN_WEIGHTS,
  isVetoed = false
): { dimensions: Record<string, number>; total: number; vetoed: boolean } {
  const dimensions: Record<string, number> = {};
  let total = 0;
  for (const [dim, weight] of Object.entries(weights)) {
    const score = Math.min(100, Math.max(0, dimensionScores[dim] ?? 0));
    dimensions[dim] = score;
    total += score * (weight / 100);
  }
  total = Math.round(total * 100) / 100;
  if (isVetoed) total = 0;
  return { dimensions, total, vetoed: isVetoed };
}