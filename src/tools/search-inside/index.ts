import { CallToolResult } from "@modelcontextprotocol/server";
import { z } from "zod";

import { isTimeout, toErrorResult } from "../../utils/errors.js";
import {
  errorTextResult,
  jsonResult,
  textResult,
} from "../../utils/results.js";
import {
  searchLanguageSchema,
  searchLimitSchema,
  searchOffsetSchema,
} from "../../utils/search.js";
import { toBareKey, withoutEmpty } from "../../utils/works.js";
import { defineTool, READ_ONLY_LOOKUP, ToolHandler } from "../types.js";

import {
  InsideAuthor,
  InsideResult,
  InsideResults,
  OpenLibraryInsideHit,
  OpenLibraryInsideResponse,
} from "./types.js";

export const SEARCH_INSIDE_TIMEOUT_MS = 30_000;
export const MAX_SNIPPETS = 2;

const FALLBACK_NOTE =
  "The exact phrase was not found. These books contain its words, but not necessarily together, so do not treat them as containing the quote.";

export const SearchInsideArgsSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, { message: "query cannot be empty" })
    .describe(
      'The text to find inside books, e.g. a remembered quote. Unquoted text is searched as one exact phrase, falling back to its separate words when nothing matches. Use double quotes to search for several phrases, e.g. "United Nations" "world hunger".',
    ),
  language: searchLanguageSchema.optional(),
  limit: searchLimitSchema,
  offset: searchOffsetSchema,
});

function toSnippet(text: string): string {
  return text
    .replace(/\{\{\{|\}\}\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function toAuthors({ edition, fields }: OpenLibraryInsideHit): InsideAuthor[] {
  return edition?.authors?.length
    ? edition.authors.map(({ key, name }) => ({
        key: key && toBareKey(key),
        name,
      }))
    : (fields?.meta_creator ?? []).map((name) => ({ name }));
}

function toInsideResult(hit: OpenLibraryInsideHit): InsideResult {
  const { edition, fields, highlight, availability } = hit;

  return withoutEmpty({
    title: edition?.title ?? fields?.meta_title?.[0],
    authors: toAuthors(hit),
    year: fields?.meta_year?.[0],
    edition_key: edition && toBareKey(edition.key),
    work_key: edition?.work_key && toBareKey(edition.work_key),
    archive_id: fields?.identifier?.[0],
    availability: availability?.status,
    snippets: (highlight?.text ?? []).slice(0, MAX_SNIPPETS).map(toSnippet),
  });
}

function unavailableResult(
  reason: string,
  cause: unknown = reason,
): CallToolResult {
  console.error("Error in search_inside:", cause);

  return errorTextResult(
    `Open Library's full-text search is temporarily unavailable (${reason}). This does not mean there were no matches; try again shortly.`,
  );
}

const handleSearchInside: ToolHandler<typeof SearchInsideArgsSchema> = async (
  { query, language, limit, offset },
  clients,
) => {
  try {
    const { data } = await clients.api.get<OpenLibraryInsideResponse>(
      "/search/inside.json",
      {
        params: {
          q: query,
          limit,
          offset,
          facets: false,
          language,
        },
        timeout: SEARCH_INSIDE_TIMEOUT_MS,
      },
    );

    const hits = data?.hits?.hits;
    if (data?.error || !hits) {
      return unavailableResult(data?.error ?? "unexpected response");
    }

    const total = data.hits?.total ?? hits.length;
    if (total === 0) {
      return textResult(
        `No books found containing: ${query}${language ? ` (language: ${language})` : ""}`,
      );
    }

    if (hits.length === 0) {
      return textResult(
        `No results at offset ${offset}: the search has ${total} matches in total. Use a smaller offset.`,
      );
    }

    const results: InsideResults = {
      num_found: total,
      offset,
      limit,
      ...(data.all_words_fallback && { note: FALLBACK_NOTE }),
      results: hits.map(toInsideResult),
    };

    return jsonResult(results);
  } catch (error) {
    return isTimeout(error)
      ? unavailableResult(
          `no response within ${SEARCH_INSIDE_TIMEOUT_MS / 1000} seconds`,
          error,
        )
      : toErrorResult(error, "search_inside");
  }
};

export const searchInsideTool = defineTool({
  name: "search_inside",
  title: "Search inside books",
  description:
    "Search the full text of scanned books for a quote or phrase, e.g. to find which books contain it. To find a book by title, author or subject use `search_books`, which is much faster: a search here can take 10 seconds or more. Returns at most `limit` results (default 10) with `num_found`, the total number of matches; page through them with `offset`. Each result has up to 2 text `snippets` and, where known, the scan's `availability` (e.g. `open`, `borrow_available`, `private`). A `note` appears when the exact phrase was not found and the results match only its separate words. A result may only be quoting the text, so do not assume any result is the original source. If the likely source is missing, search again with shorter fragments of 4-6 words from different parts of the quote: a word split across two printed lines in a scan breaks an exact match. If you recognise the quote, check the suspected book with `search_books`. Pass `edition_key` to `get_book_by_id` as `{ idType: \"olid\" }`, `work_key` to `get_work` or `get_work_editions`, and an author's `key` to `get_author_info`. Results without these keys are scans not linked to an Open Library edition; look them up by title with `search_books`.",
  schema: SearchInsideArgsSchema,
  annotations: READ_ONLY_LOOKUP,
  handler: handleSearchInside,
});
