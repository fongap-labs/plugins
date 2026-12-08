// Report generator tests (T18: report completeness).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { toJson, toJUnit, toMarkdown, toCsv } from "../lib/reporter/cli.js";

const run = {
  scenarioId: "tools.file-read", scenarioCategory: "tools", agentName: "dsh-dev",
  seed: 42, repeats: 1, timeoutMs: 30000, workingDirectory: "C:/tmp/x",
  externalModelRequests: 0, runStatus: "PASS",
  results: [{ repeat: 1, status: "PASS", durationMs: 123 }],
  startedAt: 1790000000000, finishedAt: 1790000000500
};

describe("Reporter", () => {
  it("produces valid JSON", () => {
    const j = JSON.parse(toJson(run));
    assert.equal(j.scenarioId, "tools.file-read");
    assert.equal(j.runStatus, "PASS");
  });
  it("produces JUnit XML", () => {
    const xml = toJUnit(run);
    assert.ok(xml.includes("testsuites"));
    assert.ok(xml.includes("testcase"));
  });
  it("produces Markdown", () => {
    const md = toMarkdown(run);
    assert.ok(md.includes("# Agent Test Report"));
    assert.ok(md.includes("tools.file-read"));
  });
  it("produces CSV", () => {
    const csv = toCsv([run]);
    assert.ok(csv.includes("scenarioId"));
    assert.ok(csv.includes("tools.file-read"));
  });
});
