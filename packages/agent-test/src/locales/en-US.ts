export const messages = {
  "errors": {
    "rateLimitExceeded": "The request rate limit was exceeded.",
    "internalServerError": "The mock server encountered an internal error.",
    "serviceUnavailable": "The mock service is unavailable.",
    "modelFieldRequired": "The model field is required.",
    "invalidJsonBody": "The request body is not valid JSON.",
    "noMockEndpoint": "No mock endpoint is configured for {path}.",
    "engineNotBound": "The mock model engine is not bound.",
    "scriptExhausted": "The mock model script is exhausted.",
    "toolResultMissing": "The agent did not return the expected tool result.",
    "toolCapabilityMismatch": "Expected capability {expected}; received {actual}.",
    "toolResultEqualsMismatch": "The tool result did not equal {expected}.",
    "toolResultContainsMismatch": "The tool result did not contain {expected}.",
    "toolResultMismatch": "The tool result did not match the expected value.",
    "injectedFault": "Simulated fault: {scenario}.",
    "reportUsage": "Usage: agent-test report <command> --run <path> --format json|junit|markdown|csv"
  }
};
