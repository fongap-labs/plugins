// Agent Test scenario protocol types. Mirrors schemas/scenario.schema.json.
// Kept in English per repository rule for code interfaces.

export interface ScenarioFixtureFiles {
  [relativePath: string]: string;
}

export interface ScenarioFixture {
  files: ScenarioFixtureFiles;
}

export interface ScenarioInput {
  prompt: string;
}

export interface ScenarioToolCallEmit {
  capability: string;
  arguments: unknown;
  id?: string;
}

export interface ScenarioTextEmit {
  text: string;
}

export type ScenarioEmitStep =
  | { emit: { toolCall: ScenarioToolCallEmit } }
  | { emit: ScenarioTextEmit };

export interface ScenarioToolResultExpect {
  capability?: string;
  contains?: string;
  equals?: string;
}

export interface ScenarioExpectStep {
  expect: { toolResult: ScenarioToolResultExpect };
}

export type ScenarioStep = ScenarioEmitStep | ScenarioExpectStep;

export interface ScenarioModel {
  mode: "scripted" | "recorded" | "faulted";
  steps: ScenarioStep[];
}

export interface ScenarioAssertionToolExecutionCount {
  type: "tool_execution_count";
  capability: string;
  equals: number;
}

export interface ScenarioAssertionObservedToolResult {
  type: "observed_tool_result";
  capability?: string;
  contains?: string;
  equals?: string;
}

export interface ScenarioAssertionExternalModelRequests {
  type: "external_model_requests";
  equals: number;
}

export interface ScenarioAssertionFileExists {
  type: "file_exists";
  path: string;
}

export interface ScenarioAssertionTaskStatus {
  type: "task_status";
  equals: string;
}

export type ScenarioAssertion =
  | ScenarioAssertionToolExecutionCount
  | ScenarioAssertionObservedToolResult
  | ScenarioAssertionExternalModelRequests
  | ScenarioAssertionFileExists
  | ScenarioAssertionTaskStatus;

export interface ScenarioResources {
  maxSteps?: number;
  maxMemoryBytes?: number;
  maxCpuMs?: number;
}

export type ScenarioCleanup = "remove" | "retain-on-failure" | "retain-always";

export interface Scenario {
  schemaVersion: number;
  id: string;
  category: string;
  requirements: string[];
  fixture: ScenarioFixture;
  input: ScenarioInput;
  model: ScenarioModel;
  assertions: ScenarioAssertion[];
  timeout: number;
  repeats: number;
  seed: number;
  resources: ScenarioResources;
  cleanup: ScenarioCleanup;
}

export interface ValidationError {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export const SCHEMA_VERSION = 1;