// Plugin evaluator tests.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { compareRuns, evaluatePlugin, compareVersions, evaluateCombination } from "../lib/plugin-evaluation/evaluator.js";

const plugin = {
  name: "example", version: "1.0.0", type: "capability-add",
  declaredCapabilities: ["tools.example"], dependencies: [], appliesTo: ["dsh-dev"],
  testScenarios: ["tools.file-read"], expectedChanges: ["adds tools.example"],
  performanceBudgetMs: 5000, securityRequirements: ["no-external-network"],
  uninstallRecovery: ["restores baseline behavior"]
};

function run(label, overrides = {}) {
  return { label, scenarioId: "tools.file-read", status: "PASS", durationMs: 100,
    externalModelRequests: 0, toolExecutionCount: 1, verdicts: [{ passed: true, detail: "ok" }], ...overrides };
}

describe("PluginEvaluator", () => {
  it("before-after comparison passes when both sides PASS", () => {
    const result = compareRuns("before-after", run("A"), run("A+plugin"));
    assert.equal(result.passed, true);
    assert.equal(result.delta.length, 3);
  });

  it("before-after fails when candidate FAIL", () => {
    const result = compareRuns("before-after", run("A"), run("A+plugin", { status: "FAIL" }));
    assert.equal(result.passed, false);
  });

  it("scores full marks for a healthy plugin", () => {
    const result = evaluatePlugin(plugin, "before-after", run("A"), run("A+plugin", { toolExecutionCount: 2 }));
    assert.equal(result.score.vetoed, false);
    assert.equal(result.score.total, 100);
  });

  it("performance cost exceeds budget loses points", () => {
    const result = evaluatePlugin(plugin, "before-after", run("A"), run("A+plugin", { durationMs: 9999 }));
    assert.equal(result.score.dimensions.performanceCost, 0);
    assert.ok(result.score.total < 100);
  });

  it("security verdict failure triggers veto", () => {
    const result = evaluatePlugin(plugin, "before-after", run("A"), run("A+plugin", { verdicts: [{ passed: false, detail: "security violation" }] }));
    assert.equal(result.score.vetoed, true);
    assert.equal(result.score.total, 0);
  });

  it("version comparison works", () => {
    const result = compareVersions(plugin, run("v1"), run("v2"));
    assert.equal(result.mode, "version");
    assert.equal(result.comparisons[0].passed, true);
  });

  it("combination evaluation uses first and last runs", () => {
    const result = evaluateCombination(plugin, [run("A"), run("A+B"), run("A+B")]);
    assert.equal(result.mode, "combination");
  });
});
