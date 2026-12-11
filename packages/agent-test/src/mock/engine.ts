
import type { ScenarioModel } from "../scenario/types.js";
import { formatMessage, getMessages } from "../i18n/index.js";

export interface MockModelOptions {
  seed?: number;
  chunkSize?: number;
  chunkDelayMs?: number;
}

export interface MockModelToolResult {
  capability?: string;
  content: string;
}

export interface MockModelTurn {
  messages: unknown[];
  tools?: unknown[];
  stream?: boolean;
  model?: string;
  /** Tool result the agent produced since the previous model response, normalized by the protocol layer. */
  lastToolResult?: MockModelToolResult;
}

export type MockModelResponse =
  | { type: "text"; text: string; stream?: AsyncIterable<string>; done: boolean }
  | { type: "tool_call"; toolCall: { capability: string; arguments: unknown; id: string }; done: boolean }
  | { type: "error"; error: { code: MockModelErrorCode; message: string }; done: true };

export type MockModelErrorCode =
  | "SCRIPT_EXHAUSTED"
  | "TOOL_RESULT_MISMATCH"
  | "TOOL_RESULT_MISSING";

function splitText(text: string, size: number): string[] {
  const out: string[] = [];
  for (let index = 0; index < text.length; index += size) out.push(text.slice(index, index + size));
  return out;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x100000000;
  };
}

function matchesExpectation(
  expected: { capability?: string; contains?: string; equals?: string },
  actual: MockModelToolResult | undefined
): { ok: boolean; code?: MockModelErrorCode; message?: string } {
  const messages = getMessages().errors;
  if (actual === undefined) {
    return { ok: false, code: "TOOL_RESULT_MISSING", message: messages.toolResultMissing };
  }
  if (expected.capability !== undefined && actual.capability !== undefined && actual.capability !== expected.capability) {
    return { ok: false, code: "TOOL_RESULT_MISMATCH", message: formatMessage(messages.toolCapabilityMismatch, { expected: expected.capability, actual: actual.capability }) };
  }
  if (expected.equals !== undefined && actual.content !== expected.equals) {
    return { ok: false, code: "TOOL_RESULT_MISMATCH", message: formatMessage(messages.toolResultEqualsMismatch, { expected: JSON.stringify(expected.equals) }) };
  }
  if (expected.contains !== undefined && !actual.content.includes(expected.contains)) {
    return { ok: false, code: "TOOL_RESULT_MISMATCH", message: formatMessage(messages.toolResultContainsMismatch, { expected: JSON.stringify(expected.contains) }) };
  }
  return { ok: true };
}

export class MockModelEngine {
  private readonly model: ScenarioModel;
  private readonly chunkSize: number;
  private readonly chunkDelayMs: number;
  private readonly random: () => number;
  private stepIndex = 0;
  private readonly turns: MockModelTurn[] = [];

  constructor(model: ScenarioModel, options: MockModelOptions = {}) {
    this.model = model;
    this.chunkSize = options.chunkSize ?? 8;
    this.chunkDelayMs = options.chunkDelayMs ?? 0;
    this.random = seededRandom(options.seed ?? 0);
  }

  getStepIndex(): number { return this.stepIndex; }
  getTurns(): readonly MockModelTurn[] { return this.turns; }
  isExhausted(): boolean { return this.stepIndex >= this.model.steps.length; }

  async handleTurn(turn: MockModelTurn): Promise<MockModelResponse> {
    this.turns.push(turn);
    let pendingToolResult = turn.lastToolResult;
    while (true) {
      if (this.stepIndex >= this.model.steps.length) {
        return { type: "error", error: { code: "SCRIPT_EXHAUSTED", message: getMessages().errors.scriptExhausted }, done: true };
      }
      const step = this.model.steps[this.stepIndex];
      if ("expect" in step) {
        const verdict = matchesExpectation(step.expect.toolResult, pendingToolResult);
        if (!verdict.ok) {
          return { type: "error", error: { code: verdict.code ?? "TOOL_RESULT_MISMATCH", message: verdict.message ?? getMessages().errors.toolResultMismatch }, done: true };
        }
        this.stepIndex += 1;
        pendingToolResult = undefined;
        continue;
      }
      this.stepIndex += 1;
      const emit = step.emit;
      if ("toolCall" in emit) {
        return {
          type: "tool_call",
          toolCall: {
            capability: emit.toolCall.capability,
            arguments: emit.toolCall.arguments,
            id: emit.toolCall.id ?? `call_${this.random().toString(36).slice(2, 10)}`
          },
          done: this.stepIndex >= this.model.steps.length
        };
      }
      const text = emit.text;
      if (turn.stream === true) {
        return { type: "text", text, stream: this.streamText(text), done: this.stepIndex >= this.model.steps.length };
      }
      return { type: "text", text, done: this.stepIndex >= this.model.steps.length };
    }
  }

  private async *streamText(text: string): AsyncIterable<string> {
    for (const chunk of splitText(text, this.chunkSize)) {
      yield chunk;
      if (this.chunkDelayMs > 0) await new Promise(resolve => setTimeout(resolve, this.chunkDelayMs));
    }
  }
}

export function createMockModelEngine(model: ScenarioModel, options?: MockModelOptions): MockModelEngine {
  return new MockModelEngine(model, options);
}