// Metrics Collector: 统一性能及资源采集。输出样本数、Mean/Median/P95/P99/Min/Max。
// 区分冷启动/热启动、Agent 自身处理时间 vs Mock 延迟、被测 Agent vs 测试工具资源。

export interface MetricSample {
  name: string;
  value: number;
  // cold|hot, agent|mock, test|agent-under-test
  tags: Record<string, string>;
  timestamp: number;
}

export interface MetricSummary {
  name: string;
  count: number;
  mean: number;
  median: number;
  p95: number;
  p99: number;
  min: number;
  max: number;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const rank = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(rank);
  const upper = Math.ceil(rank);
  const frac = rank - lower;
  return sorted[lower] + (sorted[upper] - sorted[lower]) * frac;
}

export class MetricsCollector {
  private readonly samples: MetricSample[] = [];

  record(sample: MetricSample): void {
    this.samples.push({ ...sample, timestamp: sample.timestamp ?? Date.now() });
  }

  summary(name: string, tagFilter?: Record<string, string>): MetricSummary | undefined {
    const values = this.samples.filter(s => {
      if (s.name !== name) return false;
      if (tagFilter) {
        for (const [k, v] of Object.entries(tagFilter)) {
          if (s.tags[k] !== v) return false;
        }
      }
      return true;
    }).map(s => s.value).sort((a, b) => a - b);
    if (values.length === 0) return undefined;
    const count = values.length;
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / count;
    const median = percentile(values, 50);
    const p95 = percentile(values, 95);
    const p99 = percentile(values, 99);
    const min = values[0];
    const max = values[count - 1];
    return { name, count, mean, median, p95, p99, min, max };
  }

  allSummaries(): MetricSummary[] {
    const names = new Set(this.samples.map(s => s.name));
    const out: MetricSummary[] = [];
    for (const name of names) {
      const s = this.summary(name);
      if (s) out.push(s);
    }
    return out;
  }

  getSamples(): readonly MetricSample[] { return [...this.samples]; }
}

export function createMetricsCollector(): MetricsCollector {
  return new MetricsCollector();
}