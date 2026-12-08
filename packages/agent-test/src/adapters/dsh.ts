// DSH dev Agent Adapter.
// Spawns the delta/dev `dsh` CLI in headless mode. Process control only;
// no business logic, no capability fabrication.
import { spawn, type ChildProcessWithoutNullStreams, type SpawnOptions } from "node:child_process";

export interface DshAdapterConfig {
  /** Absolute path to the delta (DSH) dev repository checkout. */
  deltaRepoPath: string;
  /** Working directory inherited by the dsh process; defaults to deltaRepoPath. */
  cwd?: string;
  /** Environment merged into the dsh process. */
  env?: Record<string, string>;
}

export interface DshTask { prompt: string; sessionId?: string; }

export class DshAdapter {
  private readonly deltaRepoPath: string;
  private readonly cwd: string;
  private readonly env: Record<string, string>;
  private child: ChildProcessWithoutNullStreams | undefined;
  private stdout = "";
  private stderr = "";
  private exitCode: number | undefined;
  private spawn: typeof spawn;

  constructor(config: DshAdapterConfig) {
    this.deltaRepoPath = config.deltaRepoPath;
    this.cwd = config.cwd ?? config.deltaRepoPath;
    this.env = { ...(process.env as Record<string, string>), ...config.env };
    this.spawn = spawn;
  }

  discoverCapabilities(): { protocols: string[]; profile: string } {
    return { protocols: ["openai-chat", "anthropic-messages"], profile: "headless" };
  }

  async prepare(): Promise<void> { /* dsh headless needs no build step */ }
  async start(): Promise<void> { /* per-task process, nothing persistent */ }

  setSpawn(spawnFn: typeof spawn): void { this.spawn = spawnFn; }

  async submit(task: DshTask): Promise<{ id: string; exitCode: number | undefined }> {
    const sessionId = task.sessionId ?? `agent-test-${Date.now()}`;
    this.child = this.spawn("node", ["apps/cli/src/bin.ts", "headless", "--json", "--session-id", sessionId, task.prompt], {
      cwd: this.cwd,
      env: this.env,
      stdio: ["pipe", "pipe", "pipe"]
    });
    this.stdout = "";
    this.stderr = "";
    this.exitCode = undefined;

    this.child.stdout.on("data", (chunk: Buffer) => { this.stdout += chunk.toString("utf8"); });
    this.child.stderr.on("data", (chunk: Buffer) => { this.stderr += chunk.toString("utf8"); });

    await new Promise<void>((resolve, reject) => {
      this.child!.on("exit", (code) => { this.exitCode = code ?? undefined; resolve(); });
      this.child!.on("error", reject);
    });

    return { id: sessionId, exitCode: this.exitCode };
  }

  async *observe(handle: { id: string }): AsyncIterable<{ type: string; data: unknown }> {
    for (const line of this.stdout.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try { yield { type: "event", data: JSON.parse(line) }; } catch { /* non-JSON line */ }
    }
  }

  async cancel(handle: { id: string }): Promise<void> {
    if (this.child && !this.child.killed) this.child.kill();
  }

  async restart(): Promise<void> {
    await this.cancel({ id: "" });
    this.stdout = ""; this.stderr = ""; this.exitCode = undefined;
  }

  async collect(handle: { id: string }): Promise<{ stdout: string; stderr: string; exitCode: number | undefined }> {
    return { stdout: this.stdout, stderr: this.stderr, exitCode: this.exitCode };
  }

  async stop(): Promise<void> { await this.cancel({ id: "" }); }

  async cleanup(): Promise<void> {
    await this.stop();
    this.stdout = ""; this.stderr = ""; this.exitCode = undefined;
  }
}
