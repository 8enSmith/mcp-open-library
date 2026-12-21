import { CallToolResult } from "@modelcontextprotocol/server";

import { ToolDefinition } from "../tools/types.js";
import { OpenLibraryClients } from "../utils/http.js";

export async function invokeTool(
  tool: ToolDefinition,
  args: unknown,
  clients: OpenLibraryClients,
): Promise<CallToolResult> {
  return tool.handler(tool.schema.parse(args), clients);
}
