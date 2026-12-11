// Fault injection engine tests.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createFaultInjectionEngine } from "../lib/fault/engine.js";

describe("FaultInjectionEngine", () => {
  it("injects rate_limit on triggerOn and recovers after times", () => {
    const engine = createFaultInjectionEngine([{
      id: "rl-1", category: "model", scenario: "rate_limit", triggerOn: 2, times: 2
    }]);
    assert.equal(engine.evaluate("model", "rate_limit"), null);   // 1st hit, below triggerOn
    const f1 = engine.evaluate("model", "rate_limit");
    assert.equal(f1?.ruleId, "rl-1");
    assert.equal(f1?.simulated, true);
    const f2 = engine.evaluate("model", "rate_limit");
    assert.equal(f2?.ruleId, "rl-1");
    const f3 = engine.evaluate("model", "rate_limit");
    assert.equal(f3, null);
  });

  it("only injects for matching category+scenario", () => {
    const engine = createFaultInjectionEngine([{
      id: "tl-1", category: "tool", scenario: "tool_timeout", triggerOn: 1, times: 1
    }]);
    assert.equal(engine.evaluate("model", "rate_limit"), null);
    const f = engine.evaluate("tool", "tool_timeout");
    assert.equal(f?.scenario, "tool_timeout");
  });

  it("honors durationMs auto-recovery", () => {
    let now = Date.now();
    const engine = createFaultInjectionEngine([{
      id: "dur-1", category: "process", scenario: "process_interrupt", triggerOn: 1, times: 10, durationMs: 50
    }], { clock: () => now });
    const f1 = engine.evaluate("process", "process_interrupt");
    assert.ok(f1);
    const f2 = engine.evaluate("process", "process_interrupt");
    assert.ok(f2);
    now = now + 200;
    const f3 = engine.evaluate("process", "process_interrupt");
    assert.equal(f3, null);
  });

  it("marks every fault as simulated", () => {
    const engine = createFaultInjectionEngine([{
      id: "s-1", category: "mcp", scenario: "mcp_disconnect", triggerOn: 1, times: 1
    }]);
    const f = engine.evaluate("mcp", "mcp_disconnect");
    assert.equal(f?.simulated, true);
  });

  it("protocolFailure maps scenarios to statuses", () => {
    const engine = createFaultInjectionEngine([]);
    const rl = engine.protocolFailure({ ruleId: "x", category: "model", scenario: "rate_limit", attempt: 1, simulated: true });
    assert.equal(rl.status, 429);
    const ij = engine.protocolFailure({ ruleId: "x", category: "protocol", scenario: "invalid_json", attempt: 1, simulated: true });
    assert.equal(ij.status, 200);
    assert.equal(ij.body, "{not-json");
    assert.equal(ij.isFault, true);
  });

  it("tracks events and hits", () => {
    const engine = createFaultInjectionEngine([{
      id: "t-1", category: "session", scenario: "session_storage_failure", triggerOn: 1, times: 3
    }]);
    engine.evaluate("session", "session_storage_failure");
    engine.evaluate("session", "session_storage_failure");
    engine.evaluate("session", "session_storage_failure");
    assert.equal(engine.getEvents().length, 3);
    assert.equal(engine.getHits("t-1"), 3);
    assert.ok(engine.getEvents().every(e => e.simulated === true));
  });
});
