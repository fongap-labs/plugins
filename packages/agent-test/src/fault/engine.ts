// Fault Injection Engine: deterministic fault injection at clear test boundaries.
// Injects faults into protocol/model/tool boundaries without modifying the agent under test.
// All faults are simulated and explicitly flagged; never confused with real failures.

import { formatMessage, getMessages } from "../i18n/index.js";

export type FaultCategory =
  | "model" | "protocol" | "tool" | "mcp" | "plugin" | "session" | "process" | "resource";

export type FaultScenario =
  | "rate_limit" | "server_error" | "service_unavailable" | "timeout" | "connection_reset"
  | "invalid_json" | "missing_field" | "abrupt_end"
  | "tool_execution_failure" | "tool_timeout" | "duplicate_tool_response"
  | "mcp_disconnect" | "mcp_connection_failed" | "mcp_service_exit"
  | "plugin_init_failure" | "plugin_runtime_error" | "plugin_unload_error"
  | "session_storage_failure" | "session_state_inconsistent"
  | "process_interrupt" | "process_exit" | "process_restart"
  | "controlled_concurrency" | "queue_backlog" | "resource_limit";

export interface FaultRule {
  id: string;
  category: FaultCategory;
  scenario: FaultScenario;
  /** Trigger on the Nth matching request boundary (1-based). */
  triggerOn: number;
  /** Number of times to inject before auto-recovery. */
  times: number;
  /** Duration in ms after which the fault auto-recovers. */
  durationMs?: number;
  /** Deterministic seed for jitter. */
  seed?: number;
}

export interface FaultEvent {
  readonly ruleId: string;
  readonly category: FaultCategory;
  readonly scenario: FaultScenario;
  readonly attempt: number;
  readonly simulated: true; // always true: faults are injected, never real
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

export class FaultInjectionEngine {
  private readonly rules: FaultRule[];
  private readonly hits = new Map<string, number>(); // ruleId -> hit count
  private readonly active = new Map<string, { until: number; count: number }>();
  private readonly events: FaultEvent[] = [];
  private readonly random: () => number;
  private readonly clock: () => number;

  constructor(rules: FaultRule[], options: { seed?: number; clock?: () => number } = {}) {
    this.rules = rules;
    this.random = seededRandom(options.seed ?? 0);
    this.clock = options.clock ?? (() => Date.now());
  }

  /** Evaluate whether the next boundary hit should be faulted. Returns the fault or null. */
  evaluate(category: FaultCategory, scenario: FaultScenario): FaultEvent | null {
    const rule = this.rules.find(r => r.category === category && r.scenario === scenario);
    if (!rule) return null;
    const hits = (this.hits.get(rule.id) ?? 0) + 1;
    this.hits.set(rule.id, hits);

    // Only inject starting at triggerOn, up to `times` injections.
    if (hits < rule.triggerOn || hits > rule.triggerOn + rule.times - 1) return null;

    // Check duration window if set.
    const active = this.active.get(rule.id);
    const now = this.clock();
    if (rule.durationMs !== undefined) {
      if (!active) {
        this.active.set(rule.id, { until: now + rule.durationMs, count: 0 });
      }
      const a = this.active.get(rule.id)!;
      if (now > a.until) {
        this.active.delete(rule.id);
        return null; // recovered
      }
      a.count += 1;
    }

    const event: FaultEvent = {
      ruleId: rule.id,
      category,
      scenario,
      attempt: hits,
      simulated: true
    };
    this.events.push(event);
    return event;
  }

  /** Translate a fault event into a protocol-level failure response (model/protocol boundaries). */
  protocolFailure(event: FaultEvent): { status: number; body: unknown; isFault: true } {
    const messages = getMessages().errors;
    switch (event.scenario) {
      case "rate_limit": return { status: 429, body: { error: { message: messages.rateLimitExceeded, code: "rate_limit" } }, isFault: true };
      case "server_error": return { status: 500, body: { error: { message: messages.internalServerError, code: "server_error" } }, isFault: true };
      case "service_unavailable": return { status: 503, body: { error: { message: messages.serviceUnavailable, code: "service_unavailable" } }, isFault: true };
      case "invalid_json": return { status: 200, body: "{not-json", isFault: true };
      case "missing_field": return { status: 400, body: { error: { message: messages.modelFieldRequired, code: "missing_field" } }, isFault: true };
      case "abrupt_end": return { status: 200, body: "partial", isFault: true };
      default: return { status: 500, body: { error: { message: formatMessage(messages.injectedFault, { scenario: event.scenario }), code: event.scenario } }, isFault: true };
    }
  }

  getEvents(): readonly FaultEvent[] { return [...this.events]; }
  getHits(ruleId: string): number { return this.hits.get(ruleId) ?? 0; }
}

export function createFaultInjectionEngine(rules: FaultRule[], options?: { seed?: number; clock?: () => number }): FaultInjectionEngine {
  return new FaultInjectionEngine(rules, options);
}