// agent-test scenario validator unit tests.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateScenario } from "../lib/scenario/validator.js";

const base = {
  schemaVersion: 1,
  id: "tools.file-read",
  category: "tools",
  input: { prompt: "read input.txt" },
};

describe("validateScenario", () => {
  it("accepts a minimal valid scenario", () => {
    const result = validateScenario(base);
    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, []);
  });

  it("accepts the full documented example shape", () => {
    const full = { ...base, requirements: ["tools.file.read"], model: { mode: "scripted", steps: [
      { emit: { toolCall: { capability: "tools.file.read", arguments: { path: "input.txt" } } } },
      { expect: { toolResult: { contains: "agent-test-content" } } },
      { emit: { text: "done" } }
    ] }, assertions: [
      { type: "tool_execution_count", capability: "tools.file.read", equals: 1 },
      { type: "observed_tool_result", contains: "agent-test-content" },
      { type: "external_model_requests", equals: 0 }
    ] };
    const result = validateScenario(full);
    assert.equal(result.valid, true);
  });

  it("rejects missing schemaVersion", () => {
    const { ...rest } = base; delete rest.schemaVersion;
    const result = validateScenario(rest);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.path === "schemaVersion"));
  });

  it("rejects schemaVersion other than 1", () => {
    const result = validateScenario({ ...base, schemaVersion: 2 });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.path === "schemaVersion"));
  });

  it("rejects invalid id", () => {
    for (const bad of ["", "Tools.File", "bad id!", "-leading"]) {
      const result = validateScenario({ ...base, id: bad });
      assert.equal(result.valid, false, `id ${bad} should be invalid`);
    }
  });

  it("rejects duplicate requirements", () => {
    const result = validateScenario({ ...base, requirements: ["a", "a"] });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.path === "requirements"));
  });

  it("rejects missing prompt", () => {
    const result = validateScenario({ ...base, input: {} });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.path === "input.prompt"));
  });

  it("rejects step with both emit and expect", () => {
    const result = validateScenario({ ...base, model: { mode: "scripted", steps: [{ emit: { text: "hi" }, expect: { toolResult: {} } }] } });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.path.startsWith("model.steps")));
  });

  it("rejects unknown assertion type", () => {
    const result = validateScenario({ ...base, assertions: [{ type: "never_seen" }] });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.path === "assertions[0].type"));
  });

  it("rejects timeout below 1000", () => {
    const result = validateScenario({ ...base, timeout: 100 });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.path === "timeout"));
  });

  it("applies defaults for optional fields", () => {
    const result = validateScenario(base);
    assert.equal(result.valid, true);
  });
});
