// Local Mock Model Protocol Server.
// Zero-runtime-dependency HTTP server on 127.0.0.1:port, scenario-driven,
// records every request for assertions. Never proxies to a real model.
// Protocol family: OpenAI Chat Completions (/v1/chat/completions, SSE) and
// Anthropic Messages (/v1/messages, SSE). Dynamic port default; loopback only.

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { setTimeout as delay } from "node:timers/promises";
import { isIP } from "node:net";
import type { MockModelEngine, MockModelTurn, MockModelResponse } from "../mock/engine.js";
import type { NormalizedRequest, WireProtocol } from "./protocol.js";
import { normalizeRequest } from "./protocol.js";

export interface MockServerOptions {
  /** Loopback host; defaults to 127.0.0.1. */
  host?: string;
  /** TCP port; 0 requests an OS-assigned dynamic port. */
  port?: number;
  /** Engine (may be null to pre-bind ports and start later). */
  engine?: MockModelEngine | null;
}

export interface MockServerRequestRecord {
  attempt: number;
  method: string;
  path: string;
  protocol: WireProtocol | undefined;
  body: unknown;
  startedAt: number;
}

export interface MockServer {
  readonly host: string;
  readonly port: number;
  readonly baseURL: string;
  readonly records: readonly MockServerRequestRecord[];
  readonly engine: MockModelEngine | null;
  setEngine(engine: MockModelEngine): void;
  start(): Promise<void>;
  stop(): Promise<void>;
}

async function readJsonBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk as Uint8Array));
  const body = Buffer.concat(chunks).toString("utf8");
  if (body.length === 0) return undefined;
  return JSON.parse(body);
}

function sendJson(response: ServerResponse, status: number, payload: unknown): void {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function writeSse(response: ServerResponse, payload: unknown): void {
  response.write(`data: ${JSON.stringify(payload)}\n\n`);
}

async function writeStreamChunked(
  response: ServerResponse,
  stream: AsyncIterable<string>,
  model: string,
  isAnthropic: boolean
): Promise<void> {
  response.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache",
    connection: "keep-alive",
  });
  response.flushHeaders();

  if (isAnthropic) {
    writeSse(response, { type: "message_start", message: { id: `msg_${Date.now()}`, type: "message", role: "assistant", model, content: [] } });
  } else {
    writeSse(response, { id: `chatcmpl-${Date.now()}`, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model, choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }] });
  }

  let index = 0;
  for await (const chunk of stream) {
    if (isAnthropic) {
      writeSse(response, { type: "content_block_delta", index, delta: { type: "text_delta", text: chunk } });
    } else {
      writeSse(response, { id: `chatcmpl-${Date.now()}`, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model, choices: [{ index: 0, delta: { content: chunk }, finish_reason: null }] });
    }
    index += 1;
  }

  if (isAnthropic) {
    writeSse(response, { type: "message_delta", delta: { stop_reason: "end_turn" } });
    writeSse(response, { "type": "message_stop" });
  } else {
    writeSse(response, { id: `chatcmpl-${Date.now()}`, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
  }
  writeSse(response, "[DONE]");
  response.end();
}

function openAiChunk(model: string, delta: Record<string, unknown>, finishReason: string | null): Record<string, unknown> {
  return {
    id: `chatcmpl-${Date.now()}`,
    object: "chat.completion.chunk",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{ index: 0, delta, finish_reason: finishReason }]
  };
}

function writeToolCallResponse(
  response: ServerResponse,
  toolCall: { capability: string; arguments: unknown; id: string },
  model: string,
  isAnthropic: boolean
): void {
  if (isAnthropic) {
    writeSse(response, {
      type: "message_start",
      message: {
        id: `msg_${Date.now()}`,
        type: "message",
        role: "assistant",
        model,
        content: [{ type: "tool_use", id: toolCall.id, name: toolCall.capability, input: toolCall.arguments }]
      }
    });
    writeSse(response, { type: "message_delta", delta: { stop_reason: "tool_use" } });
    writeSse(response, { type: "message_stop" });
  } else {
    writeSse(response, openAiChunk(model, {
      tool_calls: [{ index: 0, id: toolCall.id, type: "function", function: { name: toolCall.capability, arguments: JSON.stringify(toolCall.arguments) } }]
    }, null));
    writeSse(response, openAiChunk(model, {}, "tool_calls"));
  }
  writeSse(response, "[DONE]");
  response.end();
}

function writeErrorResponse(
  response: ServerResponse,
  status: number,
  code: string,
  message: string,
  isAnthropic: boolean
): void {
  if (isAnthropic) {
    sendJson(response, status, { type: "error", error: { type: code, message } });
  } else {
    sendJson(response, status, { error: { message, type: code } });
  }
}

export function createMockServer(options: MockServerOptions = {}): MockServer {
  const records: MockServerRequestRecord[] = [];
  let engine: MockModelEngine | null = options.engine ?? null;
  let attempt = 0;
  let server: ReturnType<typeof createServer> | undefined;
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? 0;

  const handler = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const path = new URL(request.url ?? "/", `http://${host}`).pathname;
    attempt += 1;
    const record: MockServerRequestRecord = {
      attempt,
      method: request.method ?? "GET",
      path,
      protocol: undefined,
      body: undefined,
      startedAt: Date.now()
    };
    records.push(record);

    let body: unknown;
    try { body = await readJsonBody(request); } catch {
      sendJson(response, 400, { error: { message: "invalid JSON body", code: "invalid_json" } });
      return;
    }
    record.body = body;

    let protocol: WireProtocol | undefined;
    let normalized: NormalizedRequest | undefined;
    if (path.endsWith("/v1/chat/completions") && request.method === "POST") {
      protocol = "openai-chat";
    } else if (path.endsWith("/v1/messages") && request.method === "POST") {
      protocol = "anthropic-messages";
    } else {
      sendJson(response, 404, { error: { message: `no mock endpoint for ${path}`, code: "no_mock_endpoint" } });
      return;
    }
    record.protocol = protocol;

    try { normalized = normalizeRequest(protocol, body); } catch (error) {
      writeErrorResponse(response, 400, "invalid_request", String(error), protocol === "anthropic-messages");
      return;
    }

    if (engine === null) {
      writeErrorResponse(response, 503, "engine_unbound", "mock engine not bound", protocol === "anthropic-messages");
      return;
    }

    const turn = normalized.turn;
    const model = turn.model ?? "mock-model";
    const isAnthropic = protocol === "anthropic-messages";

    let result: MockModelResponse;
    try { result = await engine.handleTurn(turn); } catch (error) {
      writeErrorResponse(response, 500, "server_error", String(error), isAnthropic);
      return;
    }

    if (result.type === "error") {
      const status = result.error.code === "SCRIPT_EXHAUSTED" ? 503 : 400;
      writeErrorResponse(response, status, result.error.code, result.error.message, isAnthropic);
      return;
    }

    if (result.type === "tool_call") {
      if (turn.stream === true) {
        writeToolCallResponse(response, result.toolCall, model, isAnthropic);
      } else {
        const toolCall = result.toolCall;
        if (isAnthropic) {
          sendJson(response, 200, {
            id: `msg_${Date.now()}`,
            type: "message",
            role: "assistant",
            model,
            content: [{ type: "tool_use", id: toolCall.id, name: toolCall.capability, input: toolCall.arguments }]
          });
        } else {
          sendJson(response, 200, {
            id: `chatcmpl-${Date.now()}`,
            object: "chat.completion",
            created: Math.floor(Date.now() / 1000),
            model,
            choices: [{
              index: 0,
              message: {
                role: "assistant",
                tool_calls: [{ index: 0, id: toolCall.id, type: "function", "function": { name: toolCall.capability, arguments: JSON.stringify(toolCall.arguments) } }]
              },
              finish_reason: "tool_calls"
            }]
          });
        }
      }
      return;
    }

    if (result.type === "text") {
      if (turn.stream === true && result.stream !== undefined) {
        await writeStreamChunked(response, result.stream, model, isAnthropic);
      } else {
        if (isAnthropic) {
          sendJson(response, 200, { id: `msg_${Date.now()}`, type: "message", role: "assistant", model, content: [{ type: "text", text: result.text }] });
        } else {
          sendJson(response, 200, { id: `chatcmpl-${Date.now()}`, object: "chat.completion", created: Math.floor(Date.now() / 1000), model, choices: [{ index: 0, message: { role: "assistant", content: result.text }, finish_reason: "stop" }] });
        }
      }
      return;
    }
  };

  server = createServer((request, response) => {
    handler(request, response).catch(error => {
      try { sendJson(response, 500, { error: { message: String(error), code: "server_error" } }); } catch { /* closed */ }
    });
  });

  const start = async (): Promise<void> => {
    if (server === undefined) throw new Error("mock server already started");
    await new Promise<void>((resolve, reject) => {
      server!.once("error", reject);
      server!.listen(port, host, () => {
        server!.off("error", reject);
        resolve();
      });
    });
  };

  const stop = async (): Promise<void> => {
    if (server === undefined) return;
    await new Promise<void>(resolve => server!.close(() => resolve()));
    server = undefined;
  };

  return {
    host,
    get port(): number {
      if (server === undefined) return port;
      return (server.address() as { port: number }).port;
    },
    get baseURL(): string {
      if (server === undefined) return `http://${host}:${port}`;
      return `http://${host}:${(server.address() as { port: number }).port}`;
    },
    get records(): readonly MockServerRequestRecord[] { return records; },
    get engine(): MockModelEngine | null { return engine; },
    setEngine: (e: MockModelEngine) => { engine = e; },
    start,
    stop
  };
}