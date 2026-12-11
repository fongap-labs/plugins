// agent-test local mock server tests.
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { createMockModelEngine } from "../lib/mock/engine.js";
import { createMockServer } from "../lib/local-server/server.js";

let server;
before(async () => {
  server = createMockServer({ host: "127.0.0.1", port: 0 });
  await server.start();
});
after(async () => {
  await server.stop();
});

function makeEngine(steps) {
  return createMockModelEngine({ mode: "scripted", steps }, { seed: 42 });
}

describe("Local Mock Server", () => {
  it("serves OpenAI chat completions (text)", async () => {
    server.setEngine(makeEngine([{ emit: { text: "hello" } }]));
    const res = await fetch(server.baseURL + "/v1/chat/completions", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: "test", messages: [{ role: "user", content: "hi" }] })
    });
    const json = await res.json();
    assert.equal(json.choices[0].message.content, "hello");
    assert.equal(json.choices[0].finish_reason, "stop");
  });

  it("serves Anthropic messages (text)", async () => {
    server.setEngine(makeEngine([{ emit: { text: "bonjour" } }]));
    const res = await fetch(server.baseURL + "/v1/messages", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: "test", messages: [{ role: "user", content: "hi" }] })
    });
    const json = await res.json();
    assert.equal(json.content[0].text, "bonjour");
    assert.equal(json.type, "message");
  });

  it("serves tool call via OpenAI format", async () => {
    server.setEngine(makeEngine([{ emit: { toolCall: { capability: "tools.file.read", arguments: { path: "a.txt" } } } }]));
    const res = await fetch(server.baseURL + "/v1/chat/completions", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: "test", messages: [{ role: "user", content: "read a.txt" }] })
    });
    const json = await res.json();
    assert.equal(json.choices[0].message.tool_calls[0].function.name, "tools.file.read");
    assert.equal(json.choices[0].finish_reason, "tool_calls");
  });

  it("serves tool call via Anthropic format", async () => {
    server.setEngine(makeEngine([{ emit: { toolCall: { capability: "tools.file.read", arguments: { path: "b.txt" } } } }]));
    const res = await fetch(server.baseURL + "/v1/messages", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: "test", messages: [{ role: "user", content: "read b.txt" }] })
    });
    const json = await res.json();
    assert.equal(json.content[0].type, "tool_use");
    assert.equal(json.content[0].name, "tools.file.read");
  });

  it("returns 404 for unknown paths", async () => {
    const res = await fetch(server.baseURL + "/v1/unknown", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    assert.equal(res.status, 404);
  });

  it("returns 400 for invalid JSON", async () => {
    const res = await fetch(server.baseURL + "/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json" }, body: "not-json" });
    assert.equal(res.status, 400);
  });

  it("records requests for assertions", async () => {
    server.setEngine(makeEngine([{ emit: { text: "ok" } }]));
    await fetch(server.baseURL + "/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: "test", messages: [] }) });
    assert.equal(server.records.length > 0, true);
    assert.equal(server.records.at(-1).path, "/v1/chat/completions");
    assert.equal(server.records.at(-1).protocol, "openai-chat");
  });
});
