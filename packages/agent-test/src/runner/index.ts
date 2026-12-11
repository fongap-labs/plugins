// Execution Runner: no-UI automation runner for agent-test scenarios.
// Isolated temp working directory, deterministic seed, timeout, result recording.
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import type { Scenario } from "../scenario/types.js";
import type { AgentArtifacts } from "../adapters/types.js";
import { verifyAll } from "../verifier/index.js";

export interface RunnerAgent {
  prepare(): Promise<void>;
  start(): Promise<void>;
  submit(task: { prompt: string }): Promise<{ id: string }>;
  collect(handle: { id: string }): Promise<AgentArtifacts>;
  cancel(handle: { id: string }): Promise<void>;
  stop(): Promise<void>;
  cleanup(): Promise<void>;
}

export interface RunnerConfig {
  agent: RunnerAgent;
  agentName: string;
  scenario: Scenario;
  cwd?: string;
  timeoutMs?: number;
  agentVersion?: string;
  commitSha?: string;
}

export type RunStatus = "PASS" | "FAIL" | "ERROR" | "TIMEOUT" | "SKIPPED" | "UNSUPPORTED";

export interface RepeatResult {
  repeat: number;
  status: RunStatus;
  error?: string;
  artifacts?: AgentArtifacts;
  verdicts?: Array<{ passed: boolean; detail: string }>;
  durationMs: number;
}

export interface RunResult {
  scenarioId: string;
  scenarioCategory: string;
  agentName: string;
  agentVersion?: string;
  commitSha?: string;
  seed: number;
  repeats: number;
  timeoutMs: number;
  workingDirectory: string;
  externalModelRequests: number;
  runStatus: RunStatus;
  results: RepeatResult[];
  startedAt: number;
  finishedAt: number;
}

export class ExecutionRunner {
  private readonly config: RunnerConfig;
  private readonly cwd: string;

  constructor(config: RunnerConfig) {
    this.config = config;
    this.cwd = config.cwd ?? mkdtempSync(join(tmpdir(), "agent-test-"));
  }

  async run(): Promise<RunResult> {
    const scenario = this.config.scenario;
    const startedAt = Date.now();
    const results: RepeatResult[] = [];
    const timeoutMs = this.config.timeoutMs ?? scenario.timeout;

    for (let repeat = 0; repeat < scenario.repeats; repeat += 1) {
      const repeatStart = Date.now();
      let status: RunStatus = "PASS";
      let artifacts: AgentArtifacts | undefined;
      let verdicts: RepeatResult["verdicts"];
      let error: string | undefined;
      try {
        this.writeFixtures(scenario);
        await this.config.agent.prepare();
        await this.config.agent.start();
        const handle = await withTimeout(
          () => this.config.agent.submit({ prompt: scenario.input.prompt }),
          timeoutMs,
          "task submit timed out"
        );
        artifacts = await withTimeout(
          () => this.config.agent.collect(handle),
          timeoutMs,
          "artifact collection timed out"
        );
        const checks = verifyAll(scenario.assertions, artifacts);
        verdicts = checks.map(v => ({ passed: v.passed, detail: v.detail }));
        if (artifacts.status === "failed") status = "FAIL";
        else if (checks.some(v => !v.passed)) status = "FAIL";
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : String(caught);
        if (caught instanceof TimeoutError) status = "TIMEOUT";
        else status = "ERROR";
        error = message;
      } finally {
        try { await this.config.agent.stop(); } catch { /* best effort stop */ }
      }
      results.push({ repeat, status, error, artifacts, verdicts, durationMs: Date.now() - repeatStart });
    }

    const runStatus = results.some(r => r.status === "ERROR") ? "ERROR"
      : results.some(r => r.status === "TIMEOUT") ? "TIMEOUT"
      : results.some(r => r.status === "FAIL") ? "FAIL"
      : "PASS";

    return {
      scenarioId: scenario.id,
      scenarioCategory: scenario.category,
      agentName: this.config.agentName,
      agentVersion: this.config.agentVersion,
      commitSha: this.config.commitSha,
      seed: scenario.seed,
      repeats: scenario.repeats,
      timeoutMs,
      workingDirectory: this.cwd,
      externalModelRequests: results.reduce((n, r) => n + (r.artifacts?.externalModelRequests ?? 0), 0),
      runStatus,
      results,
      startedAt,
      finishedAt: Date.now()
    };
  }

  private writeFixtures(scenario: Scenario): void {
    for (const [rel, content] of Object.entries(scenario.fixture.files)) {
      if (rel.includes("..")) throw new Error(`fixture path escapes working directory: ${rel}`);
      const target = join(this.cwd, rel);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    }
  }

  cleanup(): void {
    try { rmSync(this.cwd, { recursive: true, force: true }); } catch { /* best effort */ }
  }
}

export class TimeoutError extends Error {
  constructor(message: string) { super(message); this.name = "TimeoutError"; }
}

function withTimeout<T>(fn: () => Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    fn().finally(() => { clearTimeout(timer); }),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new TimeoutError(message)), ms);
    })
  ]);
}
