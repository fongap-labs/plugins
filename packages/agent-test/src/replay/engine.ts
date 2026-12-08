// Replay engine driver: consumes recorded turns as scripted mock model steps.
// Strict ordering verifies each recorded request against the agent's actual request.

import type { MockModelTurn, MockModelResponse } from "../mock/engine.js";
import type { ReplayFile, ReplayOptions, ReplayRecordedTurn } from "./types.js";

export interface ReplayStep {
  emit: { toolCall?: { capability: string; arguments: unknown; id: string }; text?: string };
  expect?: { toolResult?: { capability?: string; contains?: string; equals?: string } };
}

function responseToStep(turn: ReplayRecordedTurn): ReplayStep {
  const { response } = turn;
  const step: ReplayStep = { emit: {} };
  if (response.type === "tool_call" && response.toolCall) {
    step.emit.toolCall = response.toolCall;
  } else if (response.type === "text") {
    step.emit.text = response.text ?? "";
  } else if (response.type === "error") {
    // Surface recorded errors as script exhaustion so the runner surfaces the recorded outcome.
    step.emit.text = `[replay:${response.error?.code ?? "error"}:${response.error?.message ?? ""}]`;
  }
  return step;
}

export class ReplayEngine {
  private readonly file: ReplayFile;
  private readonly options: ReplayOptions;
  private sessionIndex = 0;
  private turnIndex = 0;
  private recordedRequests: string[] = [];
  private currentSessionId: string | undefined = undefined;

  constructor(file: ReplayFile, options: ReplayOptions = {}) {
    this.file = file;
    this.options = options;
  }

  getStepIndex(): number { return this.turnIndex; }
  isExhausted(): boolean { return this.sessionIndex >= this.file.sessions.length || this.turnIndex >= this.currentSession.turns.length; }

  private get currentSession() { return this.file.sessions[this.sessionIndex]; }

  async nextStep(sessionId?: string): Promise<{ step: ReplayStep | null; recordedRequest?: ReplayRecordedTurn["request"] }> {
    if (sessionId && sessionId !== this.currentSessionId && this.file.sessions.some(s => s.id === sessionId)) {
      this.sessionIndex = this.file.sessions.findIndex(s => s.id === sessionId);
      this.turnIndex = 0;
      this.currentSessionId = sessionId;
    }
    if (this.isExhausted()) return { step: null };
    const turn = this.currentSession.turns[this.turnIndex];
    this.turnIndex += 1;
    this.recordedRequests.push(JSON.stringify(turn.request));
    return { step: responseToStep(turn), recordedRequest: turn.request };
  }

  verifyOrdering(actualRequest: unknown): { ok: boolean; message?: string } {
    if (!this.options.strictOrdering) return { ok: true };
    const expected = this.recordedRequests[this.turnIndex - 1];
    if (!expected) return { ok: true };
    if (JSON.stringify(actualRequest) !== expected) {
      return { ok: false, message: `request ordering mismatch at turn ${this.turnIndex}` };
    }
    return { ok: true };
  }

  getRecordedRequests(): string[] { return [...this.recordedRequests]; }
}

export function createReplayEngine(file: ReplayFile, options?: ReplayOptions): ReplayEngine {
  return new ReplayEngine(file, options);
}