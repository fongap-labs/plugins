import { messages as enUSMessages } from "../locales/en-US.js";
import { messages as zhCNMessages } from "../locales/zh-CN.js";

export function getMessages(locale: string = process.env.AGENT_TEST_LOCALE ?? "en-US") {
  return locale === "zh-CN" ? zhCNMessages : enUSMessages;
}

export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => String(values[key] ?? match));
}
