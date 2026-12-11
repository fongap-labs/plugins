// agent-test mock model engine tests.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createMockModelEngine } from "../lib/mock/engine.js";

const steps = (value) => ({ mode: "scripted", steps: value });

describe("MockModelEngine", () => {
  it("returns scripted tool call then text", async () => {
    const engine = createMockModelEngine(steps([
      { emit: { toolCall: { capability: "tools.file.read", arguments: { path: "input.txt" }, id: "call-1" } } },
      { emit: { text: "done" } }
    ]));
    const first = await engine.handleTurn({ messages: [] });
    assert.equal(first.type, "tool_call");
    assert.equal(first.toolCall.capability, "tools.file.read");
    assert.equal(first.toolCall.id, "call-1");
    const second = await engine.handleTurn({ messages: [] });
    assert.equal(second.type, "text");
    assert.equal(second.text, "done");
    assert.equal(engine.isExhausted(), true);
  });

  it("gates expect step on actual tool result", async () => {
    const engine = createMockModelEngine(steps([
      { emit: { toolCall: { capability: "tools.file.read", arguments: {} } } },
      { expect: { toolResult: { capability: "tools.file.read", contains: "content" } } },
      { emit: { text: "after" } }
    ]));
    const first = await engine.handleTurn({ messages: [] });
    assert.equal(first.type, "tool_call");
    const gate = await engine.handleTurn({ messages: [], lastToolResult: { capability: "tools.file.read", content: "no-match" } });
    assert.equal(gate.type, "error");
    assert.equal(gate.error.code, "TOOL_RESULT_MISMATCH");
    const passed = await engine.handleTurn({ messages: [], lastToolResult: { capability: "tools.file.read", content: "has content inside" } });
    assert.equal(passed.type, "text");
    assert.equal(passed.text, "after");
  });

  it("fails when expect step receives no tool result", async () => {
    const engine = createMockModelEngine(steps([
      { expect: { toolResult: { contains: "x" } } }
    ]));
    const result = await engine.handleTurn({ messages: [] });
    assert.equal(result.type, "error");
    assert.equal(result.error.code, "TOOL_RESULT_MISSING");
  });

  it("reports script exhaustion", async () => {
    const engine = createMockModelEngine(steps([{ emit: { text: "only" } }]));
    await engine.handleTurn({ messages: [] });
    const result = await engine.handleTurn({ messages: [] });
    assert.equal(result.type, "error");
    assert.equal(result.error.code, "SCRIPT_EXHAUSTED");
  });

  it("streams text chunks deterministically", async () => {
    const engine = createMockModelEngine(steps([{ emit: { text: "abcdefgh" } }]), { chunkSize: 3 });
    const result = await engine.handleTurn({ messages: [], stream: true });
    assert.equal(result.type, "text");
    const chunks = [];
    for await (const chunk of result.stream) chunks.push(chunk);
    assert.deepEqual(chunks, ["abc", "def", "gh"]);
  });

  it("generates stable call ids from seed", async () => {
    const build = () => createMockModelEngine(steps([{ emit: { toolCall: { capability: "c", arguments: 1 } } }]), { seed: 7 });
    const a = await build().handleTurn({ messages: [] });
    const b = await build().handleTurn({ messages: [] });
    assert.equal(a.toolCall.id, b.toolCall.id);
  });
});
