// Independent Verifier: checks observed artifacts against scenario assertions.
// No knowledge of the scenario's intent; only evaluates evidence.
import type { ScenarioAssertion } from "../scenario/types.js";
import type { AgentArtifacts } from "../adapters/types.js";

export interface VerificationResult {
  assertion: ScenarioAssertion;
  passed: boolean;
  detail: string;
}

export function verifyAssertion(
  assertion: ScenarioAssertion,
  artifacts: AgentArtifacts
): VerificationResult {
  switch (assertion.type) {
    case "tool_execution_count": {
      const count = artifacts.toolCalls.filter(tc => tc.capability === assertion.capability).length;
      const passed = count === assertion.equals;
      return { assertion, passed, detail: `tool_execution_count(${assertion.capability}) expected ${assertion.equals}, got ${count}` };
    }
    case "observed_tool_result": {
      const results = artifacts.toolResults.filter(r => assertion.capability === undefined || r.capability === assertion.capability);
      let passed = false;
      for (const r of results) {
        if (assertion.equals !== undefined && r.content === assertion.equals) { passed = true; break; }
        if (assertion.contains !== undefined && r.content.includes(assertion.contains)) { passed = true; break; }
      }
      return { assertion, passed, detail: `observed_tool_result(${assertion.capability ?? "any"}) ${passed ? "matched" : "not matched"}` };
    }
    case "external_model_requests": {
      const passed = artifacts.externalModelRequests === assertion.equals;
      return { assertion, passed, detail: `external_model_requests expected ${assertion.equals}, got ${artifacts.externalModelRequests}` };
    }
    case "file_exists": {
      const passed = artifacts.files.has(assertion.path);
      return { assertion, passed, detail: `file_exists(${assertion.path}) ${passed ? "yes" : "no"}` };
    }
    case "task_status": {
      const passed = artifacts.status === assertion.equals;
      return { assertion, passed, detail: `task_status expected ${assertion.equals}, got ${artifacts.status}` };
    }
  }
  return { assertion, passed: false, detail: "unknown assertion type" };
}

export function verifyAll(
  assertions: ScenarioAssertion[],
  artifacts: AgentArtifacts
): VerificationResult[] {
  return assertions.map(a => verifyAssertion(a, artifacts));
}