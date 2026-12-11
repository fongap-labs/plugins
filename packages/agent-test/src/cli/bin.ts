#!/usr/bin/env node
// Agent Test CLI — UI-free automation entry point.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createMockModelEngine } from "../mock/engine.js";
import { createMockServer } from "../local-server/server.js";
import { toJson, toJUnit, toMarkdown, toCsv, type RunResult } from "../reporter/cli.js";

function optionValue(argv: readonly string[], name: string): string | undefined {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

async function main(argv: readonly string[]): Promise<number> {
  const command = argv[2];
  if (command === undefined) {
    console.error("Usage: agent-test <doctor|list-scenarios|serve|report> [options]");
    return 1;
  }
  switch (command) {
    case "doctor": {
      console.log("agent-test doctor OK");
      return 0;
    }
    case "list-scenarios": {
      const dir = join(process.cwd(), "fixtures");
      for (const name of readdirSync(dir)) {
        if (name.endsWith(".scenario.json")) console.log(name.replace(/\.scenario\.json$/, ""));
      }
      return 0;
    }
    case "serve": {
      const scenarioId = optionValue(argv, "--scenario");
      if (scenarioId === undefined) {
        console.error("--scenario is required");
        return 1;
      }
      const scenario = JSON.parse(readFileSync(join(process.cwd(), "fixtures", scenarioId + ".scenario.json"), "utf8"));
      const engine = createMockModelEngine(scenario.model, { seed: scenario.seed ?? 0 });
      const server = createMockServer({ port: 0 });
      await server.start();
      server.setEngine(engine);
      process.stdout.write(server.baseURL + "\n");
      return 0;
    }
    case "report": {
      const runPath = optionValue(argv, "--run");
      if (runPath === undefined) {
        console.error("--run <path> is required");
        return 1;
      }
      const result: RunResult = JSON.parse(readFileSync(runPath, "utf8"));
      const format = optionValue(argv, "--format") ?? "json";
      switch (format) {
        case "junit": process.stdout.write(toJUnit(result) + "\n"); break;
        case "markdown": process.stdout.write(toMarkdown(result) + "\n"); break;
        case "csv": process.stdout.write(toCsv([result]) + "\n"); break;
        case "json": default: process.stdout.write(toJson(result) + "\n"); break;
      }
      return 0;
    }
    default:
      console.error("unknown command: " + command);
      return 1;
  }
}

if (import.meta.main) {
  main(process.argv).then(code => process.exit(code)).catch(error => {
    console.error(error instanceof Error ? error.stack : String(error));
    process.exit(1);
  });
}
