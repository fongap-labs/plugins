export const messages = {
  "errors": {
    "rateLimitExceeded": "请求过于频繁。",
    "internalServerError": "模拟服务器发生内部错误。",
    "serviceUnavailable": "模拟服务暂时不可用。",
    "modelFieldRequired": "请求中缺少 model 字段。",
    "invalidJsonBody": "请求正文不是有效的 JSON。",
    "noMockEndpoint": "未配置路径为 {path} 的模拟端点。",
    "engineNotBound": "尚未绑定模拟模型引擎。",
    "scriptExhausted": "模拟模型脚本已耗尽。",
    "toolResultMissing": "Agent 未返回预期的工具结果。",
    "toolCapabilityMismatch": "预期能力为 {expected}；实际收到 {actual}。",
    "toolResultEqualsMismatch": "工具结果与预期值 {expected} 不相等。",
    "toolResultContainsMismatch": "工具结果不包含预期内容 {expected}。",
    "toolResultMismatch": "工具结果与预期值不匹配。",
    "injectedFault": "已模拟故障：{scenario}。",
    "reportUsage": "用法：运行 agent-test report 命令，使用 --run 指定文件路径，并使用 --format 选择 json、junit、markdown 或 csv 格式。"
  }
};
