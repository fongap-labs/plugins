// Scoring: 两套独立评分体系（Agent Engineering Score / Plugin Effect Score）。
// 权重版本化，通过集中配置管理，不硬编码业务代码。

export interface ScoreWeights {
  [dimension: string]: number;
}

export const AGENT_SCORE_VERSION = "1.0";
export const PLUGIN_SCORE_VERSION = "1.0";

export const DEFAULT_AGENT_WEIGHTS: ScoreWeights = {
  "运行核心": 15,
  "任务管理": 10,
  "上下文管理": 10,
  "会话与记忆": 10,
  "工具与 MCP": 10,
  "插件机制": 10,
  "异常恢复": 10,
  "安全隐私": 10,
  "性能与资源": 10,
  "模型协议": 5
};

export const DEFAULT_PLUGIN_WEIGHTS: ScoreWeights = {
  "功能有效性": 30,
  "功能增益": 25,
  "兼容性": 15,
  "性能成本": 10,
  "安全性": 10,
  "可逆性": 10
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
  vetoed = false
): { dimensions: Record<string, number>; total: number; vetoed: boolean } {
  const dimensions: Record<string, number> = {};
  let total = 0;
  for (const [dim, weight] of Object.entries(weights)) {
    const score = Math.min(100, Math.max(0, dimensionScores[dim] ?? 0));
    dimensions[dim] = score;
    total += score * (weight / 100);
  }
  total = Math.round(total * 100) / 100;
  if (vetoed) total = 0;
  return { dimensions, total, vetoed };
}