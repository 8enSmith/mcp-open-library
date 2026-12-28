import { CallToolResult } from "@modelcontextprotocol/server";
import axios from "axios";

import { errorTextResult } from "./results.js";

export function isNotFound(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404;
}

export function isTimeout(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT")
  );
}

export function describeError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const { status, statusText } = error.response ?? {};
    const detail = status
      ? `${status}${statusText ? ` ${statusText}` : ""}`
      : error.message;
    return `Open Library API error: ${detail}`;
  }

  if (error instanceof Error) {
    return `Open Library API error: ${error.message}`;
  }

  return "Open Library API error: unknown error";
}

export function toErrorResult(
  error: unknown,
  toolName: string,
): CallToolResult {
  console.error(`Error in ${toolName}:`, error);

  return errorTextResult(describeError(error));
}

/**
 * The `tools/call` boundary: anything a handler throws becomes a tool error, not
 * a protocol error. Per the MCP spec, errors originating from a tool "SHOULD be
 * reported inside the result object, with `isError` set to `true` ... Otherwise,
 * the LLM would not be able to see that an error occurred and self-correct."
 * Only failures in *finding* a tool stay protocol-level.
 */
export function toToolError(error: unknown, toolName: string): CallToolResult {
  console.error(`Unexpected error in ${toolName}:`, error);

  const detail = error instanceof Error ? error.message : String(error);
  return errorTextResult(`Unexpected error in ${toolName}: ${detail}`);
}
