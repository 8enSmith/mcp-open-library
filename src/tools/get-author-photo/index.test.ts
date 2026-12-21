import { describe, it, expect, vi, beforeEach } from "vitest";

import { axiosErrorWithStatus } from "../../test-support/axios-error.js";
import { invokeTool } from "../../test-support/invoke-tool.js";
import { schemaIssues } from "../../test-support/schema-issues.js";
import { OpenLibraryClients } from "../../utils/http.js";

import { GetAuthorPhotoArgsSchema, getAuthorPhotoTool } from "./index.js";

describe("handleGetAuthorPhoto", () => {
  let head: ReturnType<typeof vi.fn>;
  let clients: OpenLibraryClients;

  beforeEach(() => {
    head = vi.fn();
    clients = {
      api: { get: vi.fn() },
      covers: { head },
    } as unknown as OpenLibraryClients;
  });

  it("should return the photo URL when the photo exists", async () => {
    head.mockResolvedValue({ status: 200 });

    const result = await invokeTool(
      getAuthorPhotoTool,
      { olid: "OL23919A" },
      clients,
    );

    expect(head).toHaveBeenCalledWith("/a/olid/OL23919A-L.jpg", {
      params: { default: false },
    });
    expect(result).toEqual({
      content: [
        {
          type: "text",
          text: "https://covers.openlibrary.org/a/olid/OL23919A-L.jpg",
        },
      ],
    });
  });

  it("should report when no photo is available", async () => {
    head.mockRejectedValue(axiosErrorWithStatus(404, "Not Found"));

    const result = await invokeTool(
      getAuthorPhotoTool,
      { olid: "OL99999999A" },
      clients,
    );

    expect(result).toEqual({
      content: [
        {
          type: "text",
          text: "No author photo available for OLID OL99999999A.",
        },
      ],
    });
  });

  // Only a 404 means "no such photo". Any other failing status is an upstream
  // problem, and reporting a URL for it would claim the image exists.
  it("should return an error result for a failing status other than 404", async () => {
    head.mockRejectedValue(axiosErrorWithStatus(503, "Service Unavailable"));

    const result = await invokeTool(
      getAuthorPhotoTool,
      { olid: "OL23919A" },
      clients,
    );

    expect(result).toEqual({
      content: [
        {
          type: "text",
          text: "Open Library API error: 503 Service Unavailable",
        },
      ],
      isError: true,
    });
  });

  it("should return an error result when the request fails", async () => {
    head.mockRejectedValue(new Error("socket hang up"));

    const result = await invokeTool(
      getAuthorPhotoTool,
      { olid: "OL23919A" },
      clients,
    );

    expect(result).toEqual({
      content: [
        { type: "text", text: "Open Library API error: socket hang up" },
      ],
      isError: true,
    });
  });

  describe("GetAuthorPhotoArgsSchema", () => {
    it.each([
      [
        { olid: "invalid-olid-format" },
        ["olid: OLID must be in the format OL<number>A"],
      ],
      [
        { olid: "" },
        [
          "olid: OLID cannot be empty",
          "olid: OLID must be in the format OL<number>A",
        ],
      ],
      [{}, ["olid: Invalid input: expected string, received undefined"]],
      [null, ["Invalid input: expected object, received null"]],
    ])("rejects %j", (args, issues) => {
      expect(schemaIssues(GetAuthorPhotoArgsSchema, args)).toEqual(issues);
    });
  });
});
