// Replay Engine: versioned record/replay of model interactions.
// Deterministic replay of historical model responses without touching a real model.
//
// Replay file format (schemaVersion 1):
// { id, createdAt, description, redacted, sessions: [{ id, turns: [{ index, request, response, outcome, chunks, startedAt, finishedAt }] }] }
// Sensitive headers are redacted before persisting (no API keys, no tokens).

import { readFileSync } from "node:fs";
import type { MockModelResponse } from "../mock/engine.js";

export type ReplayOutcome = "completed" | "reset" | "stalled" | "client_closed" | "server_error";

export interface ReplayRecordedRequest {
  readonly protocol: string;
  readonly path: string;
  readonly method: string;
  readonly body: unknown;
  readonly headers?: Record<string, string>;
}

export interface ReplayRecordedResponse {
  readonly type: "text" | "tool_call" | "error";
  readonly text?: string;
  readonly toolCall?: { capability: string; arguments: unknown; id: string };
  readonly error?: { code: string; message: string };
  readonly outcome?: ReplayOutcome;
  readonly chunksSent?: number;
}

export interface ReplayRecordedTurn {
  readonly index: number;
  readonly request: ReplayRecordedRequest;
  readonly response: ReplayRecordedResponse;
  readonly startedAt: number;
  readonly finishedAt: number;
}

export interface ReplaySession {
  readonly id: string;
  readonly turns: ReplayRecordedTurn[];
}

export interface ReplayFile {
  readonly schemaVersion: number;
  readonly id: string;
  readonly createdAt: number;
  readonly description?: string;
  readonly redacted: boolean;
  readonly sessions: ReplaySession[];
}

export interface ReplayOptions {
  sessionId?: string;
  strictOrdering?: boolean;
  honorTiming?: boolean;
}

const SENSITIVE_HEADERS = new Set(["authorization", "x-api-key", "api-key", "proxy-authorization"]);

function redactHeaders(headers: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!headers) return undefined;
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (SENSITIVE_HEADERS.has(name.toLowerCase())) out[name] = "[REDACTED]";
    else out[name] = value;
  }
  return out;
}

export function recordTurn(
  index: number,
  protocol: string,
  path: string,
  method: string,
  body: unknown,
  headers: Record<string, string> | undefined,
  response: MockModelResponse,
  outcome: ReplayOutcome,
  chunksSent: number,
  startedAt: number,
  finishedAt: number
): ReplayRecordedTurn {
  return {
    index,
    request: { protocol, path, method, body, headers: redactHeaders(headers) },
    response: {
      type: response.type,
      text: response.type === "text" ? response.text : undefined,
      toolCall: response.type === "tool_call" ? response.toolCall : undefined,
      error: response.type === "error" ? response.error : undefined,
      outcome,
      chunksSent
    },
    startedAt,
    finishedAt
  };
}

export function loadReplayFile(filePath: string): ReplayFile {
  const raw = readFileSync(filePath, "utf8");
  const value = JSON.parse(raw);
  if (!value || value.schemaVersion !== 1 || !Array.isArray(value.sessions)) {
    throw new Error(`invalid replay file ${filePath}: expected schemaVersion 1 with sessions`);
  }
  return value as ReplayFile;
}

export function createReplaySession(id: string): ReplaySession {
  return { id, turns: [] };
}