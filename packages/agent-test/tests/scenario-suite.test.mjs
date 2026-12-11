// Scenario suite validation: all fixtures must parse and validate.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { loadScenario } from "../lib/scenario/loader.js";

const FIXTURES = join(import.meta.dirname, "..", "fixtures");

describe("Scenario suite", () => {
  const files = readdirSync(FIXTURES).filter(f => f.endsWith(".scenario.json"));

  it("has at least 60 scenarios", () => {
    assert.ok(files.length >= 60, `expected >= 60 scenarios, got ${files.length}`);
  });

  it("all scenarios validate against the protocol", () => {
    for (const file of files) {
      const loaded = loadScenario(join(FIXTURES, file));
      assert.equal(loaded.scenario.schemaVersion, 1, file);
      assert.ok(loaded.scenario.id.length > 0, file);
      assert.ok(loaded.scenario.input.prompt.length > 0, file);
    }
  });

  it("covers ten required categories", () => {
    const categories = new Set(files.map(f => loadScenario(join(FIXTURES, f)).scenario.category));
    for (const required of ["agent-runtime", "task-management", "context", "session", "tools", "plugin", "recovery", "security", "performance", "protocol"]) {
      assert.ok(categories.has(required), `missing category ${required}`);
    }
  });

  it("every scenario declares at least one assertion", () => {
    for (const file of files) {
      const loaded = loadScenario(join(FIXTURES, file));
      assert.ok(loaded.scenario.assertions.length >= 1, file);
    }
  });
});
