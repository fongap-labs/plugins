// Isolation: T16 security isolation primitives.
// Isolated temp working directory, loopback-only mock server, credential stripping,
// external network guard for agent process spawn, and cleanup verification.

import { mkdtempSync, mkdirSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const SENSITIVE_ENV_PATTERNS = [
  /^DEEPSEEK_API_KEY$/i,
  /^OPENAI_API_KEY$/i,
  /^ANTHROPIC_API_KEY$/i,
  /TOKEN$/i,
  /SECRET$/i,
  /PASSWORD$/i,
  /^AWS_/i,
  /^AZURE_/i
];

export interface IsolatedEnvironment {
  readonly root: string;
  readonly workspace: string;
  readonly sessions: string;
  readonly home: string;
  cleanup(): void;
}

/** Create a fully isolated environment: temp root, workspace, sessions, isolated DSH home. */
export function createIsolatedEnvironment(prefix = "agent-test-iso-"): IsolatedEnvironment {
  const root = mkdtempSync(join(tmpdir(), prefix));
  const workspace = join(root, "workspace");
  const sessions = join(root, "sessions");
  const home = join(root, "dsh-home");
  mkdirSync(workspace, { recursive: true });
  mkdirSync(sessions, { recursive: true });
  mkdirSync(home, { recursive: true });
  return {
    root, workspace, sessions, home,
    cleanup() {
      try { rmSync(root, { recursive: true, force: true }); } catch { /* best effort */ }
    }
  };
}

/** Strip credential-carrying environment variables; keep explicitly allowed mock keys. */
export function sanitizeEnvironment(env: Record<string, string>, allow: readonly string[] = []): Record<string, string> {
  const allowed = new Set(allow.map(name => name.toUpperCase()));
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(env)) {
    if (allowed.has(name.toUpperCase())) { out[name] = value; continue; }
    if (SENSITIVE_ENV_PATTERNS.some(pattern => pattern.test(name))) continue;
    out[name] = value;
  }
  return out;
}

/** Assert the mock server is loopback-only (host must be 127.0.0.1/localhost/::1). */
export function assertLoopbackHost(host: string): void {
  const ok = host === "127.0.0.1" || host === "localhost" || host === "::1";
  if (!ok) throw new Error(`mock server host must be loopback, got ${host}`);
}

/** Verify cleanup actually removed the isolated root. */
export function verifyCleanup(env: IsolatedEnvironment): boolean {
  return !existsSync(env.root);
}

/** Network guard for spawn: build env that blocks real model endpoints by unsetting their keys. */
export function buildIsolatedSpawnEnv(base: Record<string, string>, mockBaseURL: string): Record<string, string> {
  const sanitized = sanitizeEnvironment(base, ["AGENT_TEST_MOCK_KEY"]);
  return {
    ...sanitized,
    AGENT_TEST_MOCK_BASE_URL: mockBaseURL,
    // Force no-proxy so loopback mock is reached directly.
    NO_PROXY: "127.0.0.1,localhost",
    no_proxy: "127.0.0.1,localhost"
  };
}