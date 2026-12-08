// Metrics + Scoring tests.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createMetricsCollector } from "../lib/metrics/collector.js";
import { computeAgentScore, computePluginScore, DEFAULT_AGENT_WEIGHTS, DEFAULT_PLUGIN_WEIGHTS, AGENT_SCORE_VERSION, PLUGIN_SCORE_VERSION } from "../lib/scoring/index.js";

describe("MetricsCollector", () => {
  it("computes summary statistics", () => {
    const collector = createMetricsCollector();
    [100, 200, 300, 400, 500].forEach((v, i) => collector.record({ name: "startup", value: v, tags: { phase: "cold" }, timestamp: i }));
    const s = collector.summary("startup");
    assert.equal(s.count, 5);
    assert.equal(s.mean, 300);
    assert.equal(s.median, 300);
    assert.equal(s.min, 100);
    assert.equal(s.max, 500);
    assert.ok(s.p95 >= s.median);
    assert.ok(s.p99 >= s.p95);
  });

  it("filters by tags", () => {
    const collector = createMetricsCollector();
    collector.record({ name: "latency", value: 100, tags: { source: "mock" }, timestamp: 0 });
    collector.record({ name: "latency", value: 500, tags: { source: "agent" }, timestamp: 1 });
    const mockOnly = collector.summary("latency", { source: "mock" });
    assert.equal(mockOnly.count, 1);
    assert.equal(mockOnly.mean, 100);
  });

  it("returns undefined for unknown metric", () => {
    const collector = createMetricsCollector();
    assert.equal(collector.summary("nonexistent"), undefined);
  });
});

describe("Scoring", () => {
  it("agent score weights sum to 100", () => {
    const total = Object.values(DEFAULT_AGENT_WEIGHTS).reduce((a, b) => a + b, 0);
    assert.equal(total, 100);
  });

  it("plugin score weights sum to 100", () => {
    const total = Object.values(DEFAULT_PLUGIN_WEIGHTS).reduce((a, b) => a + b, 0);
    assert.equal(total, 100);
  });

  it("agent score computes weighted total", () => {
    const scores = Object.fromEntries(Object.keys(DEFAULT_AGENT_WEIGHTS).map(k => [k, 100]));
    const result = computeAgentScore(scores);
    assert.equal(result.total, 100);
  });

  it("plugin score applies security veto", () => {
    const scores = Object.fromEntries(Object.keys(DEFAULT_PLUGIN_WEIGHTS).map(k => [k, 100]));
    const vetoed = computePluginScore(scores, DEFAULT_PLUGIN_WEIGHTS, true);
    assert.equal(vetoed.vetoed, true);
    assert.equal(vetoed.total, 0);
  });

  it("score versions are versioned strings", () => {
    assert.equal(typeof AGENT_SCORE_VERSION, "string");
    assert.equal(typeof PLUGIN_SCORE_VERSION, "string");
  });
});
