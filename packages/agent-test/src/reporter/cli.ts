#!/usr/bin/env node
// Report Generator: JSON / JUnit XML / Markdown / CSV outputs.
import { readFileSync } from "node:fs";
import { join } from "node:path";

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
  runStatus: string;
  results: Array<{ repeat: number; status: string; error?: string; durationMs: number }>;
  startedAt: number;
  finishedAt: number;
}

function escXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function toJson(result: RunResult): string {
  return JSON.stringify(result, null, 2);
}

export function toJUnit(result: RunResult): string {
  const failures = result.results.filter(r => r.status !== "PASS").length;
  const duration = (result.finishedAt - result.startedAt) / 1000;
  const lines: string[] = [];
  lines.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  lines.push(`<testsuites name="agent-test" tests="${result.results.length}" failures="${failures}" time="${duration.toFixed(3)}">`);
  lines.push(`  <testsuite name="${escXml(result.agentName)}" tests="${result.results.length}" failures="${failures}">`);
  for (const r of result.results) {
    lines.push(`    <testcase name="${escXml(result.scenarioId)}[repeat ${r.repeat}]" classname="${escXml(result.scenarioCategory)}" time="${(r.durationMs / 1000).toFixed(3)}">`);
    if (r.status !== "PASS") {
      lines.push(`      <failure message="${escXml(r.status)}">${escXml(r.error ?? r.status)}</failure>`);
    }
    lines.push(`    </testcase>`);
  }
  lines.push(`  </testsuite>`);
  lines.push(`</testsuites>`);
  return lines.join("\n");
}

export function toMarkdown(result: RunResult): string {
  const lines: string[] = [];
  lines.push(`# Agent Test Report`);
  lines.push(``);
  lines.push(`| Field | Value |`);
  lines.push(`| --- | --- |`);
  lines.push(`| Scenario | ${escXml(result.scenarioId)} |`);
  lines.push(`| Category | ${escXml(result.scenarioCategory)} |`);
  lines.push(`| Agent | ${escXml(result.agentName)} |`);
  lines.push(`| Version | ${escXml(result.agentVersion ?? "-")} |`);
  lines.push(`| Commit SHA | ${escXml(result.commitSha ?? "-")} |`);
  lines.push(`| Seed | ${result.seed} |`);
  lines.push(`| Repeats | ${result.repeats} |`);
  lines.push(`| Status | ${result.runStatus} |`);
  lines.push(`| Working Directory | ${escXml(result.workingDirectory)} |`);
  lines.push(`| External Model Requests | ${result.externalModelRequests} |`);
  lines.push(``);
  lines.push(`## Repeats`);
  lines.push(`| Repeat | Status | Duration (ms) | Error |`);
  lines.push(`| --- | --- | --- | --- |`);
  for (const r of result.results) {
    lines.push(`| ${r.repeat} | ${r.status} | ${r.durationMs} | ${escXml(r.error ?? "")} |`);
  }
  return lines.join("\n");
}

export function toCsv(results: RunResult[]): string {
  const lines: string[] = [];
  lines.push(["scenarioId","category","agent","status","repeat","durationMs","error"].join(","));
  for (const result of results) {
    for (const r of result.results) {
      lines.push([result.scenarioId, result.scenarioCategory, result.agentName, result.runStatus, r.repeat, r.durationMs, (r.error ?? "").replace(/"/g, String.fromCharCode(34, 34))].join(","));
    }
  }
  return lines.join("\n");
}

async function main(argv: string[]): Promise<number> {
  const command = argv[2];
  const runPath = argv[argv.indexOf("--run") + 1];
  const format = argv[argv.indexOf("--format") + 1] ?? "json";
  if (!command || !runPath) {
    console.error("Usage: agent-test report <command> --run <path> --format json|junit|markdown|csv");
    return 1;
  }
  const result: RunResult = JSON.parse(readFileSync(runPath, "utf8"));
  switch (format) {
    case "junit": console.log(toJUnit(result)); break;
    case "markdown": console.log(toMarkdown(result)); break;
    case "csv": console.log(toCsv([result])); break;
    case "json": default: console.log(toJson(result)); break;
  }
  return 0;
}

if (import.meta.main) {
  main(process.argv).then(code => process.exit(code)).catch(error => { console.error(error); process.exit(1); });
}