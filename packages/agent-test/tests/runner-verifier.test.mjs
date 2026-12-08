// Runner + Verifier tests with a stubbed agent (no real delta).
import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ExecutionRunner } from "../lib/runner/index.js";
import { verifyAssertion } from "../lib/verifier/index.js";

function makeArtifacts(overrides = {}) {
  return {
    files: new Map([["input.txt", "agent-test-content"]]),
    toolCalls: [{ capability: "tools.file.read", arguments: { path: "input.txt" }, id: "c1" }],
    toolResults: [{ capability: "tools.file.read", content: "agent-test-content" }],
    externalModelRequests: 0,
    exitCode: 0,
    status: "completed",
    ...overrides
  };
}

function stubAgent(artifacts) {
  return {
    async prepare() {},
    async start() {},
    async submit() { return { id: "task-1" }; },
    async collect() { return artifacts; },
    async cancel() {},
    async stop() {},
    async cleanup() {}
  };
}

const scenario = {
  schemaVersion: 1,
  id: "tools.file-read",
  category: "tools",
  requirements: ["tools.file.read"],
  fixture: { files: { "input.txt": "agent-test-content" } },
  input: { prompt: "read input.txt" },
  model: { mode: "scripted", steps: [] },
  assertions: [
    { type: "tool_execution_count", capability: "tools.file.read", equals: 1 },
    { type: "observed_tool_result", capability: "tools.file.read", contains: "agent-test-content" },
    { type: "external_model_requests", equals: 0 }
  ],
  timeout: 30000,
  repeats: 1,
  seed: 42,
  resources: { maxSteps: 50 },
  cleanup: "remove"
};

describe("ExecutionRunner", () => {
  const runners = [];
  afterEach(() => { for (const r of runners) r.cleanup(); runners.length = 0; });

  it("runs a passing scenario end-to-end", async () => {
    const runner = new ExecutionRunner({ agent: stubAgent(makeArtifacts()), agentName: "stub-dsh", scenario });
    runners.push(runner);
    const result = await runner.run();
    assert.equal(result.runStatus, "PASS");
    assert.equal(result.results.length, 1);
    assert.equal(result.results[0].status, "PASS");
    assert.equal(result.results[0].verdicts.length, 3);
    assert.ok(result.results[0].verdicts.every(v => v.passed));
    assert.equal(result.externalModelRequests, 0);
    assert.equal(result.agentName, "stub-dsh");
    assert.equal(result.seed, 42);
  });

  it("marks FAIL when assertions are not met", async () => {
    const runner = new ExecutionRunner({ agent: stubAgent(makeArtifacts({ toolCalls: [], toolResults: [] })), agentName: "stub-dsh", scenario });
    runners.push(runner);
    const result = await runner.run();
    assert.equal(result.runStatus, "FAIL");
    assert.equal(result.results[0].verdicts.some(v => !v.passed), true);
  });

  it("injects fixtures into an isolated working directory", async () => {
    const runner = new ExecutionRunner({ agent: stubAgent(makeArtifacts()), agentName: "stub-dsh", scenario });
    runners.push(runner);
    const result = await runner.run();
    assert.ok(existsSync(join(result.workingDirectory, "input.txt")));
  });

  it("propagates agent failure status", async () => {
    const runner = new ExecutionRunner({ agent: stubAgent(makeArtifacts({ status: "failed" })), agentName: "stub-dsh", scenario });
    runners.push(runner);
    const result = await runner.run();
    assert.equal(result.runStatus, "FAIL");
  });
});

describe("Independent Verifier", () => {
  it("detects tool_execution_count mismatch", () => {
    const artifacts = makeArtifacts({ toolCalls: [] });
    const verdict = verifyAssertion({ type: "tool_execution_count", capability: "tools.file.read", equals: 1 }, artifacts);
    assert.equal(verdict.passed, false);
  });
  it("detects file_exists absence", () => {
    const artifacts = makeArtifacts({ files: new Map() });
    const verdict = verifyAssertion({ type: "file_exists", path: "missing.txt" }, artifacts);
    assert.equal(verdict.passed, false);
  });
  it("passes task_status when completed", () => {
    const verdict = verifyAssertion({ type: "task_status", equals: "completed" }, makeArtifacts());
    assert.equal(verdict.passed, true);
  });
  it("fails external_model_requests when non-zero", () => {
    const verdict = verifyAssertion({ type: "external_model_requests", equals: 0 }, makeArtifacts({ externalModelRequests: 3 }));
    assert.equal(verdict.passed, false);
  });
});
