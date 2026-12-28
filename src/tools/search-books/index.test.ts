import { describe, expect, it, vi, beforeEach } from "vitest";

import { jsonBody } from "../../test-support/fake-clients.js";
import { invokeTool } from "../../test-support/invoke-tool.js";
import { schemaIssues } from "../../test-support/schema-issues.js";
import { OpenLibraryClients } from "../../utils/http.js";
import { SEARCH_FIELDS } from "../../utils/search.js";

import { searchBooksTool, SearchBooksArgsSchema } from "./index.js";

describe("handleSearchBooks", () => {
  let get: ReturnType<typeof vi.fn>;
  let clients: OpenLibraryClients;

  beforeEach(() => {
    get = vi.fn();
    clients = {
      api: { get },
      covers: { head: vi.fn() },
    } as unknown as OpenLibraryClients;
  });

  it("should search with a free-form query and default paging", async () => {
    get.mockResolvedValue({
      data: {
        numFound: 20970,
        docs: [
          {
            title: "Dune",
            author_name: ["Frank Herbert"],
            key: "/works/OL893415W",
            edition_count: 100,
          },
        ],
      },
    });

    const result = await invokeTool(searchBooksTool, { q: "dune" }, clients);

    expect(get).toHaveBeenCalledWith("/search.json", {
      params: { fields: SEARCH_FIELDS, limit: 10, offset: 0, q: "dune" },
    });

    expect(jsonBody(result)).toEqual({
      num_found: 20970,
      offset: 0,
      limit: 10,
      results: [
        {
          title: "Dune",
          authors: ["Frank Herbert"],
          first_publish_year: null,
          open_library_work_key: "/works/OL893415W",
          edition_count: 100,
        },
      ],
    });
  });

  it("should forward every supplied criterion, language and sort", async () => {
    get.mockResolvedValue({
      data: { numFound: 1, docs: [{ title: "x", key: "/works/x" }] },
    });

    await invokeTool(
      searchBooksTool,
      {
        title: "earthsea",
        author: "le guin",
        subject: "fantasy",
        place: "gont",
        person: "ged",
        publisher: "puffin",
        isbn: "9780140306767",
        language: "eng",
        sort: "old",
        limit: 5,
        offset: 10,
      },
      clients,
    );

    expect(get).toHaveBeenCalledWith("/search.json", {
      params: {
        fields: SEARCH_FIELDS,
        limit: 5,
        offset: 10,
        title: "earthsea",
        author: "le guin",
        subject: "fantasy",
        place: "gont",
        person: "ged",
        publisher: "puffin",
        isbn: "9780140306767",
        language: "eng",
        sort: "old",
      },
    });
  });

  it("should omit criteria that were not supplied", async () => {
    get.mockResolvedValue({
      data: { numFound: 1, docs: [{ title: "x", key: "/works/x" }] },
    });

    await invokeTool(searchBooksTool, { author: "le guin" }, clients);

    expect(get).toHaveBeenCalledWith("/search.json", {
      params: {
        fields: SEARCH_FIELDS,
        limit: 10,
        offset: 0,
        author: "le guin",
      },
    });
  });

  it("should surface the best edition's identifiers", async () => {
    get.mockResolvedValue({
      data: {
        numFound: 1,
        docs: [
          {
            title: "Dune",
            key: "/works/OL893415W",
            editions: {
              numFound: 141,
              docs: [
                {
                  key: "/books/OL7500941M",
                  isbn: ["9780425038918", "0425038912"],
                },
              ],
            },
          },
        ],
      },
    });

    const result = await invokeTool(
      searchBooksTool,
      { title: "dune" },
      clients,
    );

    // edition_key is deliberately prefix-free so it can be handed straight to
    // get_book_by_id as an olid.
    expect(jsonBody(result).results[0].best_edition).toEqual({
      edition_key: "OL7500941M",
      isbn_13: "9780425038918",
      isbn_10: "0425038912",
    });
  });

  it("should report the criteria used when nothing matches", async () => {
    get.mockResolvedValue({ data: { docs: [] } });

    const result = await invokeTool(
      searchBooksTool,
      { title: "nope", author: "nobody" },
      clients,
    );

    expect(result).toEqual({
      content: [
        {
          type: "text",
          text: 'No books found matching: title="nope", author="nobody"',
        },
      ],
    });
  });

  it("should report the total when the offset is past the last match", async () => {
    get.mockResolvedValue({ data: { numFound: 42, docs: [] } });

    const result = await invokeTool(
      searchBooksTool,
      { q: "dune", offset: 500 },
      clients,
    );

    expect(result).toEqual({
      content: [
        {
          type: "text",
          text: "No results at offset 500: the search has 42 matches in total. Use a smaller offset.",
        },
      ],
    });
  });

  it("should return an error result for API failures", async () => {
    const axiosError = new Error("Request failed");
    Object.defineProperty(axiosError, "isAxiosError", { value: true });
    Object.defineProperty(axiosError, "response", {
      value: { status: 500, statusText: "Internal Server Error" },
    });

    get.mockRejectedValue(axiosError);

    const result = await invokeTool(searchBooksTool, { q: "dune" }, clients);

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

  describe("SearchBooksArgsSchema", () => {
    it("should accept a single criterion", () => {
      expect(SearchBooksArgsSchema.safeParse({ isbn: "123" }).success).toBe(
        true,
      );
    });

    it("names the accepted criteria when given none", () => {
      expect(schemaIssues(SearchBooksArgsSchema, {})).toEqual([
        expect.stringContaining(
          "Provide at least one search criterion: q, title, author, subject, place, person, publisher, isbn",
        ),
      ]);
    });

    it.each([{ q: "dune", sort: "notasort" }, { q: "" }])(
      "rejects %j",
      (args) => {
        expect(SearchBooksArgsSchema.safeParse(args).success).toBe(false);
      },
    );

    it("should reject a language code that is not three letters", () => {
      expect(
        SearchBooksArgsSchema.safeParse({ q: "dune", language: "en" }).success,
      ).toBe(false);
    });

    // A three-character length check alone would forward these to the API,
    // which answers numFound: 0 rather than saying the code was malformed.
    it("should reject a three-character code that is not lowercase letters", () => {
      for (const language of ["123", "@@@", "ENG", "e1g", "en "]) {
        expect(
          SearchBooksArgsSchema.safeParse({ q: "dune", language }).success,
          language,
        ).toBe(false);
      }
    });

    it("should accept the MARC special codes", () => {
      for (const language of ["eng", "mis", "mul", "und", "zxx"]) {
        expect(
          SearchBooksArgsSchema.safeParse({ q: "dune", language }).success,
          language,
        ).toBe(true);
      }
    });
  });
});
