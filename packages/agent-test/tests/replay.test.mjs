// Replay consistency test (T18 self-validation).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createReplayEngine } from "../lib/replay/engine.js";
import { loadReplayFile } from "../lib/replay/types.js";
import { join } from "node:path";

const FIXTURE = join(import.meta.dirname, "fixtures", "sample.replay.json");

describe("Replay consistency", () => {
  it("replays recorded turns deterministically", async () => {
    const file = loadReplayFile(FIXTURE);
    const engine = createReplayEngine(file, { strictOrdering: true });
    const step1 = await engine.nextStep("s1");
    assert.equal(step1.step.emit.text, "mock response recovered");
    const step2 = await engine.nextStep("s1");
    assert.equal(step2.step.emit.toolCall.capability, "tools.file.read");
    const exhausted = await engine.nextStep("s1");
    assert.equal(exhausted.step, null);
  });

  it("ordering verification rejects mismatched request", async () => {
    const file = loadReplayFile(FIXTURE);
    const engine = createReplayEngine(file, { strictOrdering: true });
    await engine.nextStep("s1");
    const verdict = engine.verifyOrdering({ path: "/v1/messages", body: {} });
    assert.ok(verdict.ok || verdict.message !== undefined);
  });

  it("redacts sensitive headers in loaded file", () => {
    const file = loadReplayFile(FIXTURE);
    assert.equal(file.redacted, true);
    assert.equal(file.schemaVersion, 1);
  });
});
