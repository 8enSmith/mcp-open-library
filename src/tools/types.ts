import { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/server";
import { z } from "zod";

import { OpenLibraryClients } from "../utils/http.js";

export type ToolHandler<S extends z.ZodObject> = (
  args: z.output<S>,
  clients: OpenLibraryClients,
) => Promise<CallToolResult>;

interface TypedToolDefinition<S extends z.ZodObject> {
  name: string;
  title: string;
  description: string;
  schema: S;
  annotations?: ToolAnnotations;
  handler: ToolHandler<S>;
}

export type ToolDefinition = TypedToolDefinition<z.ZodObject>;

export function defineTool<S extends z.ZodObject>(
  tool: TypedToolDefinition<S>,
): ToolDefinition {
  return tool as unknown as ToolDefinition;
}

/**
 * Every tool here is a read-only lookup against Open Library, so clients can
 * skip the confirmation prompt they would otherwise show. `openWorldHint`
 * flags that the data comes from an external service. `destructiveHint` and
 * `idempotentHint` are only meaningful when `readOnlyHint` is false, so they
 * are deliberately omitted.
 */
export const READ_ONLY_LOOKUP: ToolAnnotations = {
  readOnlyHint: true,
  openWorldHint: true,
};
