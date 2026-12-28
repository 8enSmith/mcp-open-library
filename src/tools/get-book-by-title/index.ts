import { z } from "zod";

import { toErrorResult } from "../../utils/errors.js";
import { jsonResult } from "../../utils/results.js";
import {
  emptySearchResult,
  OpenLibrarySearchResponse,
  SEARCH_FIELDS,
  searchLimitSchema,
  searchOffsetSchema,
  toSearchResults,
} from "../../utils/search.js";
import { defineTool, READ_ONLY_LOOKUP, ToolHandler } from "../types.js";

export const GetBookByTitleArgsSchema = z.object({
  title: z
    .string()
    .min(1, { message: "Title cannot be empty" })
    .describe("The title of the book to search for."),
  limit: searchLimitSchema,
  offset: searchOffsetSchema,
});

const handleGetBookByTitle: ToolHandler<
  typeof GetBookByTitleArgsSchema
> = async ({ title, limit, offset }, clients) => {
  try {
    const response = await clients.api.get<OpenLibrarySearchResponse>(
      "/search.json",
      {
        params: { title, fields: SEARCH_FIELDS, limit, offset },
      },
    );

    if (!response.data?.docs?.length) {
      return emptySearchResult(
        response.data?.numFound,
        offset,
        `No books found matching title: "${title}"`,
      );
    }

    return jsonResult(toSearchResults(response.data, limit, offset));
  } catch (error) {
    return toErrorResult(error, "get_book_by_title");
  }
};

export const getBookByTitleTool = defineTool({
  name: "get_book_by_title",
  title: "Find books by title",
  description:
    "Search for a book by its title on Open Library. Returns at most `limit` results (default 10) together with `num_found`, the total number of matches; page through them with `offset`. Each result carries `best_edition` — one edition of the work, with its `isbn_13`/`isbn_10` where Open Library has them, and its `edition_key`, which can be passed to `get_book_by_id` as `{ idType: \"olid\" }` for that edition's full record. Each result's `open_library_work_key` can be passed to `get_work` for the work's description, subjects and authors, or to `get_work_editions` to list its editions.",
  schema: GetBookByTitleArgsSchema,
  annotations: READ_ONLY_LOOKUP,
  handler: handleGetBookByTitle,
});
