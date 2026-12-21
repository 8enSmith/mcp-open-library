#!/usr/bin/env node
import { readFileSync } from "node:fs";

import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { TOOLS } from "./tools/registry.js";
import { toToolError } from "./utils/errors.js";
import { createOpenLibraryClients } from "./utils/http.js";
import { isMainModule } from "./utils/main-module.js";

const pkg = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { version: string };

const logError = (error: unknown) => console.error("[MCP Error]", error);

function createServer(): McpServer {
  const server = new McpServer(
    {
      name: "mcp-open-library",
      version: pkg.version,
    },
    {
      capabilities: {
        tools: { listChanged: false },
      },
    },
  );

  const clients = createOpenLibraryClients(pkg.version);

  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.schema,
        annotations: tool.annotations,
      },
      async (args) => {
        try {
          return await tool.handler(args, clients);
        } catch (error) {
          return toToolError(error, tool.name);
        }
      },
    );
  }

  server.server.onerror = logError;

  return server;
}

// Registered here rather than in the factory: the handler exists to close
// a connected transport, and a process-wide listener is a side effect that
// merely constructing the server should not have. Tests build one per case,
// which accumulated listeners past Node's warning threshold.
function main() {
  const connection = serveStdio(createServer, { onerror: logError });

  process.on("SIGINT", async () => {
    await connection.close();
    process.exit(0);
  });

  console.error("Open Library MCP server running on stdio");
}

if (isMainModule(import.meta.url)) {
  main();
}

export { createServer };
