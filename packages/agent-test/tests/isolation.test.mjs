// Isolation tests.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createIsolatedEnvironment, sanitizeEnvironment, assertLoopbackHost, verifyCleanup, buildIsolatedSpawnEnv } from "../lib/isolation/index.js";

describe("Isolation", () => {
  it("creates and cleans an isolated environment", () => {
    const env = createIsolatedEnvironment();
    assert.ok(env.root.length > 0);
    assert.ok(env.workspace.length > 0);
    env.cleanup();
    assert.equal(verifyCleanup(env), true);
  });

  it("sanitizes credential env vars", () => {
    const env = sanitizeEnvironment({
      DEEPSEEK_API_KEY: "sk-x", OPENAI_API_KEY: "sk-y", MY_TOKEN: "t", MY_SECRET: "s",
      PATH: "ok", HOME: "ok", AGENT_TEST_MOCK_KEY: "keep"
    }, ["AGENT_TEST_MOCK_KEY"]);
    assert.equal(env.DEEPSEEK_API_KEY, undefined);
    assert.equal(env.OPENAI_API_KEY, undefined);
    assert.equal(env.MY_TOKEN, undefined);
    assert.equal(env.MY_SECRET, undefined);
    assert.equal(env.PATH, "ok");
    assert.equal(env.AGENT_TEST_MOCK_KEY, "keep");
  });

  it("assertLoopbackHost rejects non-loopback", () => {
    assertLoopbackHost("127.0.0.1");
    assertLoopbackHost("localhost");
    assert.throws(() => assertLoopbackHost("0.0.0.0"));
    assert.throws(() => assertLoopbackHost("api.openai.com"));
  });

  it("builds isolated spawn env", () => {
    const env = buildIsolatedSpawnEnv({ DEEPSEEK_API_KEY: "sk", NO_PROXY: "" }, "http://127.0.0.1:9/v1");
    assert.equal(env.DEEPSEEK_API_KEY, undefined);
    assert.equal(env.NO_PROXY, "127.0.0.1,localhost");
    assert.equal(env.AGENT_TEST_MOCK_BASE_URL, "http://127.0.0.1:9/v1");
  });
});
