import { CallToolResult } from "@modelcontextprotocol/server";
import { z } from "zod";

import { ToolDefinition } from "../tools/types.js";
import { OpenLibraryClients } from "../utils/http.js";

export async function invokeTool<S extends z.ZodObject>(
  tool: ToolDefinition<S>,
  args: z.input<S>,
  clients: OpenLibraryClients,
): Promise<CallToolResult> {
  return tool.handler(tool.schema.parse(args), clients);
}
