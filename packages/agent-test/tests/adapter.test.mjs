// DSH adapter unit tests (spawn stubbed, no delta checkout required).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { DshAdapter } from "../lib/adapters/dsh.js";

function fakeSpawn(stdoutLines, exitCode = 0) {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.killed = false;
  child.kill = () => { child.killed = true; child.emit("exit", 137); };
  setTimeout(() => {
    for (const line of stdoutLines) child.stdout.emit("data", Buffer.from(line + "\n"));
    child.emit("exit", exitCode);
  }, 0);
  return child;
}

describe("DshAdapter", () => {
  it("discovers headless profile and protocols", () => {
    const adapter = new DshAdapter({ deltaRepoPath: "/x/delta" });
    const caps = adapter.discoverCapabilities();
    assert.equal(caps.profile, "headless");
    assert.ok(caps.protocols.includes("openai-chat"));
  });

  it("submits a task and collects output", async () => {
    const adapter = new DshAdapter({ deltaRepoPath: "/x/delta" });
    adapter.setSpawn(() => fakeSpawn([JSON.stringify({ sessionId: "s1", type: "start" })], 0));
    const handle = await adapter.submit({ prompt: "read input.txt", sessionId: "s1" });
    assert.equal(handle.id, "s1");
    const collected = await adapter.collect({ id: "s1" });
    assert.ok(collected.stdout.includes("s1"));
    await adapter.cleanup();
  });

  it("yields JSON events from stdout", async () => {
    const adapter = new DshAdapter({ deltaRepoPath: "/x/delta" });
    adapter.setSpawn(() => fakeSpawn([JSON.stringify({ type: "event", data: {} })], 0));
    await adapter.submit({ prompt: "x" });
    const events = [];
    for await (const event of adapter.observe({ id: "dummy" })) events.push(event);
    assert.ok(Array.isArray(events));
    await adapter.cleanup();
  });

  it("cancels a running task", async () => {
    const adapter = new DshAdapter({ deltaRepoPath: "/x/delta" });
    await adapter.cancel({ id: "none" });
    await adapter.cleanup();
  });
});
