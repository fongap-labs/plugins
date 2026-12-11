// Scenario file loader: reads JSON scenario files and validates them against the protocol schema.
// YAML support can be added later via js-yaml once governance approves the dependency.
import { readFileSync, readdirSync, type Dirent } from "node:fs";
import { join } from "node:path";
import { normalizeScenario } from "./validator.js";
import type { Scenario, ValidationResult } from "./types.js";

export interface LoadResult {
  scenario: Scenario;
  source: string;
}

export function loadScenario(filePath: string): LoadResult {
  const raw = readFileSync(filePath, "utf8");
  let value: unknown;
  try { value = JSON.parse(raw); } catch (error) {
    throw new Error(`failed to parse scenario ${filePath}: ${error instanceof Error ? error.message : String(error)}`);
  }
  const scenario = normalizeScenario(value);
  return { scenario, source: filePath };
}

export function loadScenariosFromDirectory(dir: string): LoadResult[] {
  const results: LoadResult[] = [];
  let entries: Dirent[];
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return results; }
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!entry.name.endsWith(".json") && !entry.name.endsWith(".scenario.json")) continue;
    try { results.push(loadScenario(join(dir, entry.name))); } catch { /* invalid scenarios are reported by the runner */ }
  }
  return results.sort((a, b) => a.scenario.id.localeCompare(b.scenario.id));
}
