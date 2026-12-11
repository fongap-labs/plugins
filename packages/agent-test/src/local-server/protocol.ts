// Protocol request normalizers: extract a MockModelTurn view from wire requests.
// OpenAI Chat Completions and Anthropic Messages are supported first, matching
// the pi-ai protocols the DSH dev agent uses for custom model routes.

import type { MockModelToolResult, MockModelTurn } from "../mock/engine.js";

export type WireProtocol = "openai-chat" | "anthropic-messages";

export interface NormalizedRequest {
  protocol: WireProtocol;
  turn: MockModelTurn;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map(part => {
      if (isRecord(part) && typeof part.text === "string") return part.text;
      return "";
    }).join("");
  }
  return "";
}

/** Last tool message in OpenAI chat format carries role:"tool" plus tool_call_id. */
function lastOpenAiToolResult(messages: unknown[]): MockModelToolResult | undefined {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!isRecord(message) || message.role !== "tool") continue;
    return { content: asText(message.content) };
  }
  return undefined;
}

/** Last tool_result block in Anthropic messages format. */
function lastAnthropicToolResult(messages: unknown[]): MockModelToolResult | undefined {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!isRecord(message) || message.role !== "user" || !Array.isArray(message.content)) continue;
    for (let block = message.content.length - 1; block >= 0; block -= 1) {
      const item = message.content[block];
      if (!isRecord(item) || item.type !== "tool_result") continue;
      return { content: asText(item.content) };
    }
  }
  return undefined;
}

export function normalizeRequest(protocol: WireProtocol, body: unknown): NormalizedRequest {
  if (!isRecord(body) || !Array.isArray(body.messages)) {
    throw new Error("request body must carry a messages array");
  }
  const messages = body.messages as unknown[];
  const turn: MockModelTurn = { messages, stream: body.stream === true };
  if (body.model !== undefined && typeof body.model === "string") turn.model = body.model;
  if (Array.isArray(body.tools)) turn.tools = body.tools as unknown[];
  const lastToolResult = protocol === "openai-chat" ? lastOpenAiToolResult(messages) : lastAnthropicToolResult(messages);
  if (lastToolResult !== undefined) turn.lastToolResult = lastToolResult;
  return { protocol, turn };
}