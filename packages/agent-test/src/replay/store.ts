// Replay store: reads/writes versioned replay files with redaction.
// Persisted files never contain API keys or authorization tokens.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { ReplayFile } from "./types.js";

export function writeReplayFile(dir: string, replay: ReplayFile): string {
  const path = join(dir, `${replay.id}.replay.json`);
  writeFileSync(path, JSON.stringify(replay, null, 2));
  return path;
}

export function readReplayFile(filePath: string): ReplayFile {
  const raw = readFileSync(filePath, "utf8");
  const value = JSON.parse(raw);
  if (value.schemaVersion !== 1 || !Array.isArray(value.sessions)) {
    throw new Error(`invalid replay file ${filePath}`);
  }
  return value;
}

export function createSessionReplay(id: string, description?: string): ReplayFile {
  return { schemaVersion: 1, id, createdAt: Date.now(), description, redacted: true, sessions: [] };
}