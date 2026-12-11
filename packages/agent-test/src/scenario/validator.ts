// Scenario protocol validation with no third-party dependencies.
// validateScenario is pure and never mutates its input; normalizeScenario
// returns a complete Scenario with protocol defaults applied.
import { SCHEMA_VERSION } from "./types.js";
import type { Scenario, ValidationError, ValidationResult } from "./types.js";

const MODES = new Set(["scripted", "recorded", "faulted"]);
const CLEANUPS = new Set(["remove", "retain-on-failure", "retain-always"]);
const ASSERTION_TYPES = new Set([
  "tool_execution_count",
  "observed_tool_result",
  "external_model_requests",
  "file_exists",
  "task_status"
]);
const ID_PATTERN = /^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/;

class Errors {
  readonly list: ValidationError[] = [];
  push(path: string, message: string): void {
    this.list.push({ path: path.length === 0 ? "(root)" : path, message });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function expectObject(errors: Errors, value: unknown, path: string): Record<string, unknown> | undefined {
  if (!isRecord(value)) {
    errors.push(path, "must be a plain object");
    return undefined;
  }
  return value;
}

function expectNonEmptyString(errors: Errors, value: unknown, path: string): boolean {
  if (typeof value !== "string" || value.length === 0) {
    errors.push(path, "must be a non-empty string");
    return false;
  }
  return true;
}

function expectString(errors: Errors, value: unknown, path: string): boolean {
  if (typeof value !== "string") {
    errors.push(path, "must be a string");
    return false;
  }
  return true;
}

function expectInteger(errors: Errors, value: unknown, path: string, minimum?: number): boolean {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    errors.push(path, "must be an integer");
    return false;
  }
  if (minimum !== undefined && value < minimum) {
    errors.push(path, `must be >= ${minimum}`);
    return false;
  }
  return true;
}

function expectOnlyKeys(errors: Errors, value: Record<string, unknown>, allowed: readonly string[], path: string): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) errors.push(`${path}.${key}`, "unexpected field");
  }
}

function validateSteps(errors: Errors, steps: unknown, path: string): void {
  if (!Array.isArray(steps)) {
    errors.push(path, "must be an array");
    return;
  }
  for (let index = 0; index < steps.length; index += 1) {
    const stepPath = `${path}[${index}]`;
    const step = expectObject(errors, steps[index], stepPath);
    if (step === undefined) continue;
    expectOnlyKeys(errors, step, ["emit", "expect"], stepPath);
    const hasEmit = "emit" in step;
    const hasExpect = "expect" in step;
    if (hasEmit === hasExpect) {
      errors.push(stepPath, "step must have exactly one of emit or expect");
      continue;
    }
    if (hasEmit) {
      const emitPath = `${stepPath}.emit`;
      const emit = expectObject(errors, step.emit, emitPath);
      if (emit === undefined) continue;
      expectOnlyKeys(errors, emit, ["toolCall", "text"], emitPath);
      const hasToolCall = "toolCall" in emit;
      const hasText = "text" in emit;
      if (hasToolCall === hasText) {
        errors.push(emitPath, "emit must have exactly one of toolCall or text");
        continue;
      }
      if (hasToolCall) {
        const callPath = `${emitPath}.toolCall`;
        const call = expectObject(errors, emit.toolCall, callPath);
        if (call === undefined) continue;
        expectOnlyKeys(errors, call, ["capability", "arguments", "id"], callPath);
        expectNonEmptyString(errors, call.capability, `${callPath}.capability`);
        if (call.id !== undefined) expectString(errors, call.id, `${callPath}.id`);
      } else if (!expectString(errors, emit.text, `${emitPath}.text`)) {
        errors.push(`${emitPath}.text`, "must be a string");
      }
    } else {
      const expectPath = `${stepPath}.expect`;
      const expect = expectObject(errors, step.expect, expectPath);
      if (expect === undefined) continue;
      expectOnlyKeys(errors, expect, ["toolResult"], expectPath);
      const resultPath = `${expectPath}.toolResult`;
      const result = expectObject(errors, expect.toolResult, resultPath);
      if (result === undefined) continue;
      expectOnlyKeys(errors, result, ["capability", "contains", "equals"], resultPath);
      if (result.capability !== undefined) expectString(errors, result.capability, `${resultPath}.capability`);
      if (result.contains !== undefined) expectString(errors, result.contains, `${resultPath}.contains`);
      if (result.equals !== undefined) expectString(errors, result.equals, `${resultPath}.equals`);
    }
  }
}

function validateAssertions(errors: Errors, assertions: unknown, path: string): void {
  if (!Array.isArray(assertions)) {
    errors.push(path, "must be an array");
    return;
  }
  for (let index = 0; index < assertions.length; index += 1) {
    const assertionPath = `${path}[${index}]`;
    const assertion = expectObject(errors, assertions[index], assertionPath);
    if (assertion === undefined) continue;
    const type = assertion.type;
    if (typeof type !== "string" || !ASSERTION_TYPES.has(type)) {
      errors.push(`${assertionPath}.type`, `must be one of ${[...ASSERTION_TYPES].join(", ")}`);
      continue;
    }
    if (type === "tool_execution_count") {
      expectOnlyKeys(errors, assertion, ["type", "capability", "equals"], assertionPath);
      expectNonEmptyString(errors, assertion.capability, `${assertionPath}.capability`);
      expectInteger(errors, assertion.equals, `${assertionPath}.equals`, 0);
    } else if (type === "observed_tool_result") {
      expectOnlyKeys(errors, assertion, ["type", "capability", "contains", "equals"], assertionPath);
      if (assertion.capability !== undefined) expectString(errors, assertion.capability, `${assertionPath}.capability`);
      if (assertion.contains !== undefined) expectString(errors, assertion.contains, `${assertionPath}.contains`);
      if (assertion.equals !== undefined) expectString(errors, assertion.equals, `${assertionPath}.equals`);
    } else if (type === "external_model_requests") {
      expectOnlyKeys(errors, assertion, ["type", "equals"], assertionPath);
      expectInteger(errors, assertion.equals, `${assertionPath}.equals`, 0);
    } else if (type === "file_exists") {
      expectOnlyKeys(errors, assertion, ["type", "path"], assertionPath);
      expectNonEmptyString(errors, assertion.path, `${assertionPath}.path`);
    } else if (type === "task_status") {
      expectOnlyKeys(errors, assertion, ["type", "equals"], assertionPath);
      expectNonEmptyString(errors, assertion.equals, `${assertionPath}.equals`);
    }
  }
}

export function validateScenario(value: unknown): ValidationResult {
  const errors = new Errors();
  const root = expectObject(errors, value, "");
  if (root === undefined) return { valid: false, errors: errors.list };
  expectOnlyKeys(errors, root, [
    "schemaVersion", "id", "category", "requirements", "fixture",
    "input", "model", "assertions", "timeout", "repeats", "seed",
    "resources", "cleanup"
  ], "");
  expectInteger(errors, root.schemaVersion, "schemaVersion");
  if (root.schemaVersion !== SCHEMA_VERSION) errors.push("schemaVersion", `must equal ${SCHEMA_VERSION}`);
  if (expectNonEmptyString(errors, root.id, "id") && !ID_PATTERN.test(root.id as string)) {
    errors.push("id", "must match ^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$");
  }
  expectNonEmptyString(errors, root.category, "category");
  if (root.requirements !== undefined) {
    if (!Array.isArray(root.requirements)) {
      errors.push("requirements", "must be an array");
    } else {
      for (let index = 0; index < root.requirements.length; index += 1) {
        expectNonEmptyString(errors, root.requirements[index], `requirements[${index}]`);
      }
      const unique = new Set(root.requirements as string[]);
      if (unique.size !== root.requirements.length) errors.push("requirements", "must contain unique items");
    }
  }
  if (root.fixture !== undefined) {
    const fixture = expectObject(errors, root.fixture, "fixture");
    if (fixture !== undefined) {
      expectOnlyKeys(errors, fixture, ["files"], "fixture");
      if (fixture.files !== undefined) {
        const files = expectObject(errors, fixture.files, "fixture.files");
        if (files !== undefined) {
          for (const key of Object.keys(files)) {
            expectString(errors, files[key], `fixture.files.${key}`);
          }
        }
      }
    }
  }
  const input = expectObject(errors, root.input, "input");
  if (input !== undefined) {
    expectOnlyKeys(errors, input, ["prompt"], "input");
    expectNonEmptyString(errors, input.prompt, "input.prompt");
  }
  if (root.model !== undefined) {
    const model = expectObject(errors, root.model, "model");
    if (model !== undefined) {
      expectOnlyKeys(errors, model, ["mode", "steps"], "model");
      if (model.mode !== undefined && (typeof model.mode !== "string" || !MODES.has(model.mode))) {
        errors.push("model.mode", `must be one of ${[...MODES].join(", ")}`);
      }
      validateSteps(errors, model.steps ?? [], "model.steps");
    }
  }
  validateAssertions(errors, root.assertions ?? [], "assertions");
  if (root.timeout !== undefined) expectInteger(errors, root.timeout, "timeout", 1000);
  if (root.repeats !== undefined) expectInteger(errors, root.repeats, "repeats", 1);
  if (root.seed !== undefined) expectInteger(errors, root.seed, "seed", 0);
  if (root.resources !== undefined) {
    const resources = expectObject(errors, root.resources, "resources");
    if (resources !== undefined) {
      expectOnlyKeys(errors, resources, ["maxSteps", "maxMemoryBytes", "maxCpuMs"], "resources");
      if (resources.maxSteps !== undefined) expectInteger(errors, resources.maxSteps, "resources.maxSteps", 1);
      if (resources.maxMemoryBytes !== undefined) expectInteger(errors, resources.maxMemoryBytes, "resources.maxMemoryBytes", 1);
      if (resources.maxCpuMs !== undefined) expectInteger(errors, resources.maxCpuMs, "resources.maxCpuMs", 1);
    }
  }
  if (root.cleanup !== undefined && (typeof root.cleanup !== "string" || !CLEANUPS.has(root.cleanup))) {
    errors.push("cleanup", `must be one of ${[...CLEANUPS].join(", ")}`);
  }
  return { valid: errors.list.length === 0, errors: errors.list };
}

function record(value: unknown, fallback: Record<string, unknown>): Record<string, unknown> {
  return isRecord(value) ? value : fallback;
}

export function normalizeScenario(value: unknown): Scenario {
  const result = validateScenario(value);
  if (!result.valid) {
    const detail = result.errors.map(error => `${error.path}: ${error.message}`).join("; ");
    throw new Error(`invalid scenario: ${detail}`);
  }
  const root = value as Record<string, unknown>;
  const fixture = record(root.fixture, {});
  const files = record(fixture.files, {});
  const input = record(root.input, {});
  const model = record(root.model, {});
  const resources = record(root.resources, {});
  return {
    schemaVersion: root.schemaVersion as number,
    id: root.id as string,
    category: root.category as string,
    requirements: (root.requirements as string[] | undefined) ?? [],
    fixture: { files: { ...files } as Scenario["fixture"]["files"] },
    input: { prompt: input.prompt as string },
    model: {
      mode: (model.mode as Scenario["model"]["mode"] | undefined) ?? "scripted",
      steps: (model.steps as Scenario["model"]["steps"] | undefined) ?? []
    },
    assertions: (root.assertions as Scenario["assertions"] | undefined) ?? [],
    timeout: (root.timeout as number | undefined) ?? 300000,
    repeats: (root.repeats as number | undefined) ?? 1,
    seed: (root.seed as number | undefined) ?? 0,
    resources: {
      maxSteps: (resources.maxSteps as number | undefined) ?? 50,
      maxMemoryBytes: resources.maxMemoryBytes as number | undefined,
      maxCpuMs: resources.maxCpuMs as number | undefined
    },
    cleanup: (root.cleanup as Scenario["cleanup"] | undefined) ?? "remove"
  };
}
