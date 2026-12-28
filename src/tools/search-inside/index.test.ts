import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";

import { axiosErrorWithStatus } from "../../test-support/axios-error.js";
import { fakeClients, jsonBody } from "../../test-support/fake-clients.js";
import { invokeTool } from "../../test-support/invoke-tool.js";

import { SearchInsideArgsSchema, searchInsideTool } from "./index.js";

const INSIDE = "/search/inside.json";
const QUERY = "thanks for all the fish";

const MATCHED = {
  _score: 14.8,
  highlight: {
    text: [
      "So Long, and {{{Thanks for All the Fish}}}\n‘What good are brains",
      "{{{Thanks}}} for {{{All}}} the fish",
      "a third snippet",
    ],
  },
  fields: {
    identifier: ["wishyouwerehereo0000webb_j9p8"],
    meta_title: ["Wish you were here"],
    meta_creator: ["Webb, Nick"],
    meta_year: [2003],
  },
  edition: {
    key: "/books/OL19401465M",
    title: "WISH YOU WERE HERE",
    work_key: "/works/OL12751596W",
    authors: [{ key: "/authors/OL5720260A", name: "NICK WEBB" }],
  },
  availability: { status: "private", is_readable: false },
};

const UNMATCHED = {
  highlight: { text: ["{{{Thanks for all the fish}}}"] },
  fields: {
    identifier: ["popularcontempor0000unse_x7k2"],
    meta_title: ["Popular contemporary writers"],
    meta_creator: ["Sharp, Michael D"],
  },
};

const page = (hits: unknown[], total: number, extra = {}) => ({
  hits: { total, hits },
  ...extra,
});

const search = (response: unknown, args = {}) =>
  invokeTool(
    searchInsideTool,
    { query: QUERY, ...args },
    fakeClients({ [INSIDE]: response }).clients,
  );

describe("handleSearchInside", () => {
  it("returns trimmed results, keeping scans with no Open Library edition", async () => {
    const result = await search(page([MATCHED, UNMATCHED], 949));

    expect(result.isError).toBeUndefined();
    expect(jsonBody(result)).toEqual({
      num_found: 949,
      offset: 0,
      limit: 10,
      results: [
        {
          title: "WISH YOU WERE HERE",
          authors: [{ key: "OL5720260A", name: "NICK WEBB" }],
          year: 2003,
          edition_key: "OL19401465M",
          work_key: "OL12751596W",
          archive_id: "wishyouwerehereo0000webb_j9p8",
          availability: "private",
          snippets: [
            "So Long, and Thanks for All the Fish ‘What good are brains",
            "Thanks for All the fish",
          ],
        },
        {
          title: "Popular contemporary writers",
          authors: [{ name: "Sharp, Michael D" }],
          archive_id: "popularcontempor0000unse_x7k2",
          snippets: ["Thanks for all the fish"],
        },
      ],
    });
  });

  it("falls back to the scan's metadata when the edition lacks a title and authors", async () => {
    const result = await search(
      page([{ ...MATCHED, edition: { key: "/books/OL1M" } }], 1),
    );

    expect(jsonBody(result).results[0]).toMatchObject({
      title: "Wish you were here",
      authors: [{ name: "Webb, Nick" }],
      edition_key: "OL1M",
    });
  });

  it("notes when only the separate words matched", async () => {
    const result = await search(
      page([UNMATCHED], 1, { all_words_fallback: true }),
    );

    expect(jsonBody(result).note).toContain("exact phrase was not found");
  });

  it.each([
    [{}, { limit: 10, offset: 0 }],
    [
      { language: "eng", limit: 5, offset: 20 },
      { language: "eng", limit: 5, offset: 20 },
    ],
  ])("sends %j upstream without facets", async (args, params) => {
    const { clients, get } = fakeClients({ [INSIDE]: page([MATCHED], 949) });

    await invokeTool(searchInsideTool, { query: QUERY, ...args }, clients);

    expect(get).toHaveBeenCalledWith(INSIDE, {
      params: { q: QUERY, facets: false, ...params },
      timeout: 30_000,
    });
  });

  it.each([
    ["nothing matches", {}, 0, `No books found containing: ${QUERY}`],
    [
      "nothing matches in a language",
      { language: "fre" },
      0,
      `No books found containing: ${QUERY} (language: fre)`,
    ],
    [
      "the offset is past the last match",
      { offset: 500 },
      42,
      "No results at offset 500: the search has 42 matches in total. Use a smaller offset.",
    ],
  ])("answers in text when %s", async (_, args, total, text) => {
    expect(await search(page([], total), args)).toEqual({
      content: [{ type: "text", text }],
    });
  });

  it.each([
    [
      "an error body",
      { error: "Unable to query search engine" },
      "Unable to query search engine",
    ],
    ["a body without hits", {}, "unexpected response"],
    [
      "a timeout",
      new AxiosError("timeout of 30000ms exceeded", AxiosError.ECONNABORTED),
      "no response within 30 seconds",
    ],
    [
      "a socket timeout",
      new AxiosError("connect ETIMEDOUT", AxiosError.ETIMEDOUT),
      "no response within 30 seconds",
    ],
  ])("reports search as unavailable on %s", async (_, response, reason) => {
    expect(await search(response)).toEqual({
      isError: true,
      content: [
        {
          type: "text",
          text: `Open Library's full-text search is temporarily unavailable (${reason}). This does not mean there were no matches; try again shortly.`,
        },
      ],
    });
  });

  it("reports other API failures", async () => {
    expect(
      await search(axiosErrorWithStatus(503, "Service Unavailable")),
    ).toEqual({
      isError: true,
      content: [
        {
          type: "text",
          text: "Open Library API error: 503 Service Unavailable",
        },
      ],
    });
  });

  it.each([
    {},
    { query: "   " },
    { query: QUERY, language: "English" },
    { query: QUERY, limit: 51 },
    { query: QUERY, offset: 1001 },
  ])("rejects %j", (args) => {
    expect(SearchInsideArgsSchema.safeParse(args).success).toBe(false);
  });
});
