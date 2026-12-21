import { CallToolResult } from "@modelcontextprotocol/server";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { axiosErrorWithStatus } from "../../test-support/axios-error.js";
import { invokeTool } from "../../test-support/invoke-tool.js";
import { schemaIssues } from "../../test-support/schema-issues.js";
import { OpenLibraryClients } from "../../utils/http.js";

import { GetBookCoverArgsSchema, getBookCoverTool } from "./index.js";

function coverText(result: CallToolResult) {
  return (result.content[0] as { type: "text"; text: string }).text;
}

describe("handleGetBookCover", () => {
  let head: ReturnType<typeof vi.fn>;
  let clients: OpenLibraryClients;

  beforeEach(() => {
    head = vi.fn().mockResolvedValue({ status: 200 });
    clients = {
      api: { get: vi.fn() },
      covers: { head },
    } as unknown as OpenLibraryClients;
  });

  it("should generate correct URL with ISBN", async () => {
    const result = await invokeTool(
      getBookCoverTool,
      { key: "ISBN", value: "0451526538" },
      clients,
    );

    expect(head).toHaveBeenCalledWith("/b/isbn/0451526538-L.jpg", {
      params: { default: false },
    });
    expect(coverText(result)).toBe(
      "https://covers.openlibrary.org/b/isbn/0451526538-L.jpg",
    );
  });

  it("should generate correct URL with OLID", async () => {
    const result = await invokeTool(
      getBookCoverTool,
      { key: "OLID", value: "OL7353617M" },
      clients,
    );
    expect(coverText(result)).toBe(
      "https://covers.openlibrary.org/b/olid/OL7353617M-L.jpg",
    );
  });

  it("should handle different size parameters", async () => {
    for (const size of ["S", "M", "L"] as const) {
      const result = await invokeTool(
        getBookCoverTool,
        { key: "ISBN", value: "0451526538", size },
        clients,
      );
      expect(coverText(result)).toBe(
        `https://covers.openlibrary.org/b/isbn/0451526538-${size}.jpg`,
      );
    }
  });

  it("should default to large size when size is omitted", async () => {
    const result = await invokeTool(
      getBookCoverTool,
      { key: "ISBN", value: "0451526538" },
      clients,
    );
    expect(coverText(result)).toBe(
      "https://covers.openlibrary.org/b/isbn/0451526538-L.jpg",
    );
  });

  it("should report when no cover is available", async () => {
    head.mockRejectedValue(axiosErrorWithStatus(404, "Not Found"));

    const result = await invokeTool(
      getBookCoverTool,
      { key: "OLID", value: "OL00000000M" },
      clients,
    );

    expect(result).toEqual({
      content: [
        {
          type: "text",
          text: "No cover image available for OLID OL00000000M.",
        },
      ],
    });
  });

  // Only a 404 means "no such cover". Any other failing status is an upstream
  // problem, and reporting a URL for it would claim the image exists.
  it("should return an error result for a failing status other than 404", async () => {
    head.mockRejectedValue(axiosErrorWithStatus(500, "Internal Server Error"));

    const result = await invokeTool(
      getBookCoverTool,
      { key: "ISBN", value: "0451526538" },
      clients,
    );

    expect(result).toEqual({
      content: [
        {
          type: "text",
          text: "Open Library API error: 500 Internal Server Error",
        },
      ],
      isError: true,
    });
  });

  it("should return an error result when the request fails", async () => {
    head.mockRejectedValue(new Error("timeout of 15000ms exceeded"));

    const result = await invokeTool(
      getBookCoverTool,
      { key: "ISBN", value: "0451526538" },
      clients,
    );

    expect(result).toEqual({
      content: [
        {
          type: "text",
          text: "Open Library API error: timeout of 15000ms exceeded",
        },
      ],
      isError: true,
    });
  });

  describe("GetBookCoverArgsSchema", () => {
    it("names an empty value", () => {
      expect(
        schemaIssues(GetBookCoverArgsSchema, { key: "ISBN", value: "" }),
      ).toContain("value: Value cannot be empty");
    });

    it.each([
      { key: "INVALID_KEY", value: "0451526538" },
      { key: "ISBN", value: "0451526538", size: "XL" },
      { key: "ISBN", value: "0451526538", size: null },
      {},
      { key: "ISBN" },
      { value: "0451526538" },
    ])("rejects %j", (args) => {
      expect(GetBookCoverArgsSchema.safeParse(args).success).toBe(false);
    });
  });
});
