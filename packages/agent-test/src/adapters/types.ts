// Agent Adapter interface: protocol-agnostic, framework-agnostic,
// no business logic, no capability fabrication.

export interface AgentCapability {
  id: string; // semantic capability identifier, e.g. tools.file.read
  name: string; // human-readable name
  protocol: string; // e.g. openai-chat, anthropic-messages
  tools: string[]; // concrete tool names available to the agent
}

export interface AgentCapabilities {
  capabilities: AgentCapability[];
  tools: string[]; // all tool names exposed to the agent
  modelProtocols: string[]; // supported model wire protocols
}

export interface AgentAdapter {
  /** Discover what the agent can do without running a scenario. */
  discoverCapabilities(): Promise<AgentCapabilities>;

  /** Prepare the agent environment for testing. */
  prepare(): Promise<void>;

  /** Start the agent process. */
  start(): Promise<void>;

  /** Submit a task and get a handle for observation. */
  submit(task: { prompt: string }): Promise<AgentTaskHandle>;

  /** Observe execution events as they happen. */
  observe(handle: AgentTaskHandle): AsyncIterable<AgentEvent>;

  /** Cancel a running task. */
  cancel(handle: AgentTaskHandle): Promise<void>;

  /** Restart the agent process. */
  restart(): Promise<void>;

  /** Collect observed artifacts (logs, files, metrics). */
  collect(handle: AgentTaskHandle): Promise<AgentArtifacts>;

  /** Stop the agent process. */
  stop(): Promise<void>;

  /** Clean up temporary files, processes, and state. */
  cleanup(): Promise<void>;
}

export interface AgentTaskHandle {
  id: string; // unique task identifier
  status: "running" | "completed" | "failed" | "cancelled";
}

export interface AgentEvent {
  type: "start" | "tool_call" | "tool_result" | "text" | "error" | "finish";
  timestamp: number;
  data: unknown;
}

export interface AgentArtifacts {
  /** Files produced in the working directory. */
  files: Map<string, string>;
  /** Tool calls recorded by the mock server. */
  toolCalls: Array<{ capability: string; arguments: unknown; id: string }>;
  /** Tool results observed from the agent. */
  toolResults: Array<{ capability?: string; content: string }>;
  /** External model requests made by the agent. */
  externalModelRequests: number;
  /** Agent process exit code, if any. */
  exitCode?: number;
  /** Task final status. */
  status: "running" | "completed" | "failed" | "cancelled";
}