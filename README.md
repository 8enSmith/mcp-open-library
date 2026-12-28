# MCP Open Library

[![MCP Registry](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fregistry.modelcontextprotocol.io%2Fv0.1%2Fservers%3Fsearch%3Dio.github.8enSmith%2Fmcp-open-library%26version%3Dlatest&query=%24.servers%5B0%5D.server.version&label=MCP%20Registry&prefix=v&color=blue)](https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.8enSmith/mcp-open-library)
[![Socket Badge](https://badge.socket.dev/npm/package/mcp-open-library)](https://socket.dev/npm/package/mcp-open-library)
[![Trust Score](https://archestra.ai/mcp-catalog/api/badge/quality/8enSmith/mcp-open-library)](https://archestra.ai/mcp-catalog/8ensmith__mcp-open-library)
[![Listed on MCP ServerList](https://mcp-serverlist.com/api/badge/mcp-open-library)](https://mcp-serverlist.com/mcp/mcp-open-library)
[![Listed on clauderules.net](https://clauderules.net/api/badge/8ensmith-mcp-open-library)](https://clauderules.net/mcp/8ensmith-mcp-open-library)
[![NPM](https://nodei.co/npm/mcp-open-library.png?mini=true)](https://npmjs.org/package/mcp-open-library)

A Model Context Protocol (MCP) server for the Internet Archive's Open Library API that enables AI assistants to search for book and author information.

<a href="https://glama.ai/mcp/servers/@8enSmith/mcp-open-library">
  <img width="380" height="200" src="https://glama.ai/mcp/servers/@8enSmith/mcp-open-library/badge" alt="mcp-open-library MCP server" />
</a>

## Overview

This project implements an MCP server that provides tools for AI assistants to interact with the [Open Library](https://openlibrary.org/). It allows searching the catalogue by title, author, subject and other fields, searching the full text of scanned books, retrieving the details and editions of a work, looking up a specific book by its identifier, finding authors and their details, and getting URLs for book covers and author photos. The server returns JSON projections of the Open Library responses rather than the raw payloads.

## Features

- **Book Search**: Search across titles, authors, subjects, places, people, publishers and ISBNs, with sorting and paging (`search_books`).
- **Search Inside Books**: Search the full text of scanned books for a quote or phrase, with matching snippets and paging (`search_inside`).
- **Book Search by Title**: Search for books using their title (`get_book_by_title`).
- **Author Search by Name**: Search for authors using their name, with paging (`get_authors_by_name`).
- **Get Author Details**: Retrieve detailed information for a specific author using their Open Library key (`get_author_info`).
- **Get Author Photo**: Get the URL for an author's photo using their Open Library ID (OLID) (`get_author_photo`).
- **Get Book Cover**: Get the URL for a book's cover image using various identifiers (ISBN, OCLC, LCCN, OLID, ID) (`get_book_cover`).
- **Get Book by ID**: Retrieve detailed book information using various identifiers (ISBN, LCCN, OCLC, OLID) (`get_book_by_id`).
- **Get Work Details**: Retrieve the full record for a work — the book as a whole, across all its editions — including its description, subjects and authors, using the work key the search tools return (`get_work`).
- **List Work Editions**: List the specific editions of a work, with publisher, date, language, ISBNs, page count and format, with paging (`get_work_editions`).

Search results are paged — every search tool returns at most `limit` results (default 10, maximum 50) alongside `num_found`, the total number of matches, which you page through with `offset` (maximum 1000). `get_work_editions` pages the same way, with `limit` defaulting to 20 (maximum 100) and no maximum `offset`. The two cover tools check that an image actually exists and say so when it does not, rather than handing back a URL that resolves to a blank placeholder.

Every tool is a read-only lookup and advertises itself as such with the `readOnlyHint` and `openWorldHint` annotations, which may allow a client to skip the confirmation prompt it shows for tools that could change something. These are hints: the MCP specification has clients treat annotations as untrusted unless the server is trusted, so the confirmation policy is the client's to decide. Failures — an unreachable API, a rejected argument — come back as a tool result flagged `isError`, so an assistant can read what went wrong and correct its next call rather than the request failing outright.

## Installation

### Quick Start

Nothing to install or build. With Node.js 20 or later, point an MCP client at the
package with `npx` and it will be fetched on first run:

```json
{
  "mcpServers": {
    "mcp-open-library": {
      "command": "npx",
      "args": ["-y", "mcp-open-library"]
    }
  }
}
```

In Claude Desktop that goes in `claude_desktop_config.json`; other clients use the
same shape. Restart the client and the ten tools below become available.

### One-Click Install

[![Add to Cursor](https://cursor.com/deeplink/mcp-install-dark.svg)](https://cursor.com/install-mcp?name=mcp-open-library&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsIm1jcC1vcGVuLWxpYnJhcnkiXX0%3D)
[![Install in VS Code](https://img.shields.io/badge/VS_Code-Install_Server-0098FF?logo=visualstudiocode&logoColor=white)](https://vscode.dev/redirect/mcp/install?name=mcp-open-library&config=%7B%22type%22%3A%22stdio%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22mcp-open-library%22%5D%7D)
[![Install in VS Code Insiders](https://img.shields.io/badge/VS_Code_Insiders-Install_Server-24bfa5?logo=visualstudiocode&logoColor=white)](https://insiders.vscode.dev/redirect/mcp/install?name=mcp-open-library&config=%7B%22type%22%3A%22stdio%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22mcp-open-library%22%5D%7D&quality=insiders)

Each button opens the editor's own install prompt with the `npx` config above already filled in.

### Claude Code

```bash
claude mcp add --scope user mcp-open-library -- npx -y mcp-open-library
```

`--scope user` makes the tools available in every project. Leave it off to add the
server to the current project only.

### MCP Registry

This server publishes to the official MCP Registry as
`io.github.8enSmith/mcp-open-library` from v1.0.3 onwards. Clients that
support the registry can install it by that name.

To inspect the published listing:

```bash
curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.8enSmith/mcp-open-library"
```

### Manual Installation

```bash
# Clone the repository
git clone https://github.com/8enSmith/mcp-open-library.git
cd mcp-open-library

# Install dependencies
npm install

# Build the project
npm run build
```

## Usage

### Running the Server

  1. Use the Node version pinned in `.nvmrc`. If you have `nvm` installed run `nvm use`. The server itself runs on Node 20 or later, but the Inspector needs `^22.23.4`, `^24.22.1` or `>=26.12.1`.
  2. In the `mcp-open-library` root directory run `npm run build`
  3. Next run `npm run inspector`. Once built, click the URL with the `MCP_INSPECTOR_API_TOKEN` query string parameter to open the Inspector.
  4. The server is already listed as 'index.js' (STDIO, running `build/index.js`). Switch on its toggle to connect. The card then shows 'Connected' and the MCP protocol revision in use, and 'Connection Info' shows the details
  5. Click 'Tools' in the top menu bar
  6. Try running a tool e.g. click 'Find books by title' (`get_book_by_title`)
  7. Search for a book e.g. In the title box enter 'The Hobbit' and then click 'Execute Tool'. The book details appear in the Results panel, and each request to the server is listed in the Messages panel on the right.

### Using with an MCP Client

This server implements the Model Context Protocol, which means it can be used by any MCP-compatible AI assistant or client e.g. [Claude Desktop](https://modelcontextprotocol.io/quickstart/user). The server exposes the following tools:

- `search_books`: Search the catalogue by any combination of query, title, author, subject, place, person, publisher and ISBN
- `search_inside`: Search the full text of scanned books for a quote or phrase
- `get_book_by_title`: Search for book information by title
- `get_authors_by_name`: Search for author information by name
- `get_author_info`: Get detailed information for a specific author using their Open Library Author Key
- `get_author_photo`: Get the URL for an author's photo using their Open Library Author ID (OLID)
- `get_book_cover`: Get the URL for a book's cover image using a specific identifier (ISBN, OCLC, LCCN, OLID, or ID)
- `get_book_by_id`: Get detailed book information using a specific identifier (ISBN, LCCN, OCLC, or OLID)
- `get_work`: Get the full record for a work using its Open Library work key
- `get_work_editions`: List the editions of a work using its Open Library work key

The example outputs below are illustrative. Open Library's data changes, so counts, rankings and records will differ.

**Example `search_books` input:**

```json
{
  "author": "Ursula K. Le Guin",
  "subject": "fantasy",
  "sort": "old",
  "limit": 2
}
```

**Example `search_books` output:**

```json
{
  "num_found": 52,
  "offset": 0,
  "limit": 2,
  "results": [
    {
      "title": "A Wizard of Earthsea",
      "authors": ["Ursula K. Le Guin"],
      "first_publish_year": 1968,
      "open_library_work_key": "/works/OL59798W",
      "edition_count": 87,
      "author_keys": ["OL31353A"],
      "best_edition": {
        "edition_key": "OL58719746M",
        "isbn_10": "0553116096",
        "isbn_13": "9780553116090"
      },
      "cover_url": "https://covers.openlibrary.org/b/id/13617691-M.jpg",
      "ratings_average": 3.95,
      "ebook_access": "borrowable"
    },
    {
      "title": "The Left Hand of Darkness",
      "authors": ["Ursula K. Le Guin"],
      "first_publish_year": 1969,
      "open_library_work_key": "/works/OL59800W",
      "edition_count": 92,
      "author_keys": ["OL31353A"],
      "best_edition": {
        "edition_key": "OL58688990M"
      },
      "cover_url": "https://covers.openlibrary.org/b/id/10618463-M.jpg",
      "ratings_average": 4.27,
      "ebook_access": "printdisabled"
    }
  ]
}
```

`best_edition` is one specific edition of the work — the one Open Library ranks best for your query — carrying that edition's own identifiers. Search results otherwise identify a **work** (`open_library_work_key`), which you can pass to `get_work` for its full record or to `get_work_editions` to list its editions.

The `edition_key` in `best_edition` is an OLID you can pass straight to `get_book_by_id` for the full edition record, including its complete ISBN arrays:

```json
{ "idType": "olid", "idValue": "OL58719746M" }
```

The `isbn_13` / `isbn_10` fields are omitted where Open Library holds no ISBN for that edition — as in the second result above, and roughly a third of results — while `edition_key` is essentially always present. Where an edition lists several ISBNs of one kind, the first is reported; `get_book_by_id` returns them all.

The `search_books` tool accepts the following parameters:

- At least one of `q`, `title`, `author`, `subject`, `place`, `person`, `publisher` or `isbn` — the request is rejected without one, since an unfiltered search matches the entire catalogue. `q` takes a free-form Solr query such as `subject:cyberpunk AND first_publish_year:[1980 TO 1990]`
- `language`: Optional 3-letter MARC language code (e.g. `eng`, `fre`)
- `sort`: Optional ordering — `new`, `old`, `random`, `key`, `rating`, `readinglog`, `want_to_read`, `currently_reading`, `already_read` or `title`. Omit for relevance
- `limit`: Optional, 1–50, defaults to 10
- `offset`: Optional, 0–1000, defaults to 0

**Example `search_inside` input:**

```json
{
  "query": "thanks for all the fish",
  "limit": 1
}
```

**Example `search_inside` output:**

```json
{
  "num_found": 949,
  "offset": 0,
  "limit": 1,
  "results": [
    {
      "title": "WISH YOU WERE HERE: THE OFFICIAL BIOGRAPHY OF DOUGLAS ADAMS.",
      "authors": [{ "key": "OL5720260A", "name": "NICK WEBB" }],
      "year": 2003,
      "edition_key": "OL19401465M",
      "work_key": "OL12751596W",
      "archive_id": "wishyouwerehereo0000webb_j9p8",
      "availability": "private",
      "snippets": [
        "some extraordinary mistake?’ So Long, and Thanks for All the Fish ‘What good are brains to a man? They only",
        "anticipated the touching scene in So Long, and Thanks for All the Fish when Arthur Dent is hopelessly trying to"
      ]
    }
  ]
}
```

Pass `edition_key` to `get_book_by_id` (as an `olid`), `work_key` to `get_work` or `get_work_editions`, and an author's `key` to `get_author_info`. Scans that are not linked to an Open Library edition are returned without these keys. A `note` is included when the exact phrase was not found and the results match only its separate words.

A result may only be quoting the text rather than being its original source. If the book you expect is missing, try a shorter fragment of the quote: a word split across two printed lines in a scan breaks an exact match.

Searches can take 10 seconds or more. Open Library's full-text search is sometimes unavailable, in which case the tool returns an error rather than reporting no matches.

The `search_inside` tool accepts the following parameters:

- `query`: The text to find. Unquoted text is searched as one exact phrase; use double quotes to search for several phrases
- `language`: Optional 3-letter MARC language code (e.g. `eng`, `fre`)
- `limit`: Optional, 1–50, defaults to 10
- `offset`: Optional, 0–1000, defaults to 0

**Example `get_book_by_title` input:**

```json
{
  "title": "The Hobbit",
  "limit": 1
}
```

**Example `get_book_by_title` output:**

```json
{
  "num_found": 224,
  "offset": 0,
  "limit": 1,
  "results": [
    {
      "title": "The Hobbit",
      "authors": ["J.R.R. Tolkien"],
      "first_publish_year": 1937,
      "open_library_work_key": "/works/OL27482W",
      "edition_count": 481,
      "author_keys": ["OL26320A"],
      "best_edition": {
        "edition_key": "OL51709286M",
        "isbn_13": "9780395520215",
        "isbn_10": "0395520215"
      },
      "cover_url": "https://covers.openlibrary.org/b/id/14627509-M.jpg",
      "ratings_average": 4.29,
      "ebook_access": "borrowable"
    }
  ]
}
```

**Example `get_authors_by_name` input:**

```json
{
  "name": "Ursula K. Le Guin",
  "limit": 2
}
```

**Example `get_authors_by_name` output:**

Each result's `key` can be passed to `get_author_info` for that author's full
record. Open Library can hold duplicate records for one author, so check `work_count` and
`top_work` to pick the main one. `alternate_names` is abridged here.

```json
{
  "num_found": 6,
  "offset": 0,
  "limit": 2,
  "results": [
    {
      "key": "OL31353A",
      "name": "Ursula K. Le Guin",
      "alternate_names": ["Ursula Kroeber Le Guin", "Ursula Le Guin"],
      "birth_date": "21 October 1929",
      "top_work": "The Left Hand of Darkness",
      "work_count": 253
    },
    {
      "key": "OL16568974A",
      "name": "Ursula K. Le Guin",
      "work_count": 0
    }
  ]
}
```

**Example `get_author_info` input:**

```json
{
  "author_key": "OL26320A"
}
```

**Example `get_author_info` output** (abridged: the full record is returned, including fields such as `links` and `source_records`):

```json
{
  "name": "J.R.R. Tolkien",
  "personal_name": "J. R. R. Tolkien",
  "fuller_name": "John Ronald Reuel Tolkien",
  "birth_date": "3 January 1892",
  "death_date": "2 September 1973",
  "bio": "John Ronald Reuel Tolkien (1892-1973) was a major scholar of the English language, specialising in Old and Middle English. …",
  "alternate_names": ["John Ronald Reuel Tolkien", "Tolkien"],
  "photos": [6155606, 6433524],
  "key": "/authors/OL26320A",
  "remote_ids": {
    "viaf": "95218067",
    "wikidata": "Q892"
  },
  "revision": 63,
  "last_modified": {
    "type": "/type/datetime",
    "value": "2026-07-15T21:04:07.836456"
  }
}
```

**Example `get_author_photo` input:**

```json
{
  "olid": "OL26320A"
}
```

**Example `get_author_photo` output:**

```text
https://covers.openlibrary.org/a/olid/OL26320A-L.jpg
```

When Open Library has no photo for that author, the tool says so instead of returning a URL:

```text
No author photo available for OLID OL99999999A.
```

**Example `get_book_cover` input:**

```json
{
  "key": "ISBN",
  "value": "9780547928227",
  "size": "L"
}
```

**Example `get_book_cover` output:**

```text
https://covers.openlibrary.org/b/isbn/9780547928227-L.jpg
```

As with author photos, a book with no cover produces a message rather than a URL:

```text
No cover image available for OLID OL00000000M.
```

The `get_book_cover` tool accepts the following parameters:

- `key`: The type of identifier (one of: `ISBN`, `OCLC`, `LCCN`, `OLID`, or `ID`)
- `value`: The value of the identifier
- `size`: Optional cover size (`S` for small, `M` for medium, `L` for large, defaults to `L`)

**Example `get_book_by_id` input:**

```json
{
  "idType": "isbn",
  "idValue": "9780547928227"
}
```

**Example `get_book_by_id` output:**

```json
{
  "title": "The Hobbit",
  "authors": [
    "J.R.R. Tolkien"
  ],
  "publishers": [
    "Mariner Books"
  ],
  "publish_date": "2012",
  "number_of_pages": 300,
  "isbn_13": [
    "9780547928227"
  ],
  "isbn_10": [
    "054792822X"
  ],
  "oclc": [
    "772099491",
    "993990772"
  ],
  "olid": [
    "OL33891995M"
  ],
  "open_library_edition_key": "/books/OL33891995M",
  "open_library_work_key": "/works/OL27482W",
  "cover_url": "https://covers.openlibrary.org/b/id/12003329-M.jpg",
  "info_url": "http://openlibrary.org/books/OL33891995M/The_Hobbit",
  "preview_url": "https://archive.org/details/hobbitortherebac0000tolk_y8a9"
}
```

The `get_book_by_id` tool accepts the following parameters:

- `idType`: The type of identifier (one of: `isbn`, `lccn`, `oclc`, `olid`)
- `idValue`: The value of the identifier

An example of this tool being used in Claude Desktop can be seen here:

<img width="1132" alt="image" src="https://github.com/user-attachments/assets/0865904a-f984-4f7b-a27d-6397ac59d6d2" />

**Example `get_work` input:**

```json
{
  "work_key": "/works/OL45804W"
}
```

**Example `get_work` output** (the description and subjects are shortened here):

```json
{
  "work_key": "OL45804W",
  "title": "Fantastic Mr Fox",
  "authors": [
    {
      "key": "OL34184A",
      "name": "Roald Dahl"
    }
  ],
  "description": "The main character of Fantastic Mr. Fox is an extremely clever anthropomorphized fox named Mr. Fox. He lives with his wife and four little foxes. …",
  "subjects": [
    "Animals",
    "Hunger",
    "Juvenile fiction",
    "Foxes"
  ],
  "subject_places": [
    "English countryside"
  ],
  "subject_people": [
    "Bean",
    "Boggis",
    "Bunce",
    "Mr Fox"
  ],
  "subject_times": [
    "20th Century"
  ],
  "cover_url": "https://covers.openlibrary.org/b/id/6498519-M.jpg"
}
```

The `get_work` tool accepts the following parameter:

- `work_key`: The Open Library work key, either bare (`OL45804W`) or in the `/works/OL45804W` form that `search_books`, `get_book_by_title` and `get_book_by_id` return as `open_library_work_key`

Works that Open Library has merged into another are followed to the surviving work, whose key is the `work_key` reported. Each author `key` can be passed to `get_author_info`. Fields the record lacks — a description, excerpts, external links — are omitted.

**Example `get_work_editions` input:**

```json
{
  "work_key": "OL45804W",
  "limit": 2,
  "offset": 1
}
```

**Example `get_work_editions` output:**

```json
{
  "work_key": "OL45804W",
  "num_found": 161,
  "offset": 1,
  "limit": 2,
  "editions": [
    {
      "edition_key": "OL51048152M",
      "title": "Fantastic Mr Fox",
      "publishers": [
        "Penguin Books, Limited"
      ],
      "publish_date": "2024",
      "languages": [
        "eng"
      ],
      "isbn_13": "9780241677377"
    },
    {
      "edition_key": "OL50652985M",
      "title": "Penguin Readers Level 2",
      "subtitle": "Roald Dahl Fantastic Mr Fox",
      "publishers": [
        "Penguin Books, Limited"
      ],
      "publish_date": "2024",
      "languages": [
        "eng"
      ],
      "isbn_13": "9780241610923"
    }
  ]
}
```

The `get_work_editions` tool accepts the following parameters:

- `work_key`: The Open Library work key, in either form `get_work` accepts
- `limit`: Optional maximum number of editions to return (1-100, defaults to 20)
- `offset`: Optional number of editions to skip, for paging through `num_found` (defaults to 0)

Editions come in Open Library's order, which is not by date, and the endpoint offers no filter by language or format. Each `edition_key` can be passed to `get_book_by_id` as `{ "idType": "olid" }` for that edition's full record, including author names and complete ISBN arrays.

### Docker

You can test this MCP server using Docker. To do this first run:

```bash
docker build -t mcp-open-library .
docker run -p 8080:8080 mcp-open-library
```

The image is built from the `main` branch on GitHub, not from your local checkout, so local changes are not included. Add `--no-cache` to `docker build` to pick up newer commits.

You can then test the server running within Docker via the inspector e.g.

```bash
npx @modelcontextprotocol/inspector@2 --transport http --server-url http://localhost:8080/mcp
```

## Development

### Project Structure

- `src/index.ts` - The MCP server: builds the HTTP clients and registers every tool in the
  tool registry with the SDK's `McpServer`
- `src/index.test.ts` - Tests for the server wiring, including a snapshot of the published
  tool schemas
- `src/tools/<tool-name>/` - One directory per tool, each containing `index.ts` (the
  handler, its Zod argument schema and its `ToolDefinition`), `index.test.ts`, and — for
  tools with a non-trivial API response — a `types.ts` describing that response shape
- `src/tools/registry.ts` - The `TOOLS` array, the single list of what the server exposes
- `src/tools/types.ts` - The `ToolDefinition` and `ToolHandler` contracts, and `defineTool`,
  which checks each handler against its schema
- `src/utils/` - Shared plumbing: `http.ts` (the API and covers Axios clients), `errors.ts`
  (error results), `results.ts`, `search.ts` (the shared search projection and paging schemas), `covers.ts`, `works.ts` (work
  key handling and the redirect-aware work lookup)
- `scripts/` - Release automation (`sync-server-json.mjs`, `promote-changelog.mjs`,
  `assert-release-consistency.mjs`) and its tests

A tool's input contract is declared once, as a Zod schema. The SDK generates the JSON Schema
that MCP clients see from it, and validates every call against it, so the two cannot drift.
Field descriptions come from `.describe()` on the Zod schema. Note that `.refine()` constraints
are enforced but cannot be expressed in JSON Schema — a cross-field rule has to be stated in the
tool's `description` too, or clients will never learn about it.

Adding a tool means creating the directory and adding one entry to `TOOLS` in
`src/tools/registry.ts`. `src/index.test.ts` derives its expectations from that array, so the
only test change is an updated schema snapshot (`npx vitest run -u`).

### Available Scripts

- `npm run build` - Build the TypeScript code
- `npm run watch` - Watch for changes and rebuild
- `npm test` - Run the test suite in watch mode
- `npm run test:precommit` - Run the test suite once and exit
- `npm run lint` / `npm run lint:fix` - Lint `src` and `scripts` with ESLint
- `npm run format` - Format code with Prettier
- `npm run inspector` - Run the MCP Inspector against the server. It connects on MCP protocol revision 2026-07-28 when the build supports it, and falls back to the 2025 handshake otherwise

### Running Tests

`npm test` starts Vitest in watch mode:

```bash
npm test
```

For a single pass — what the pre-commit hook and CI run — use:

```bash
npm run test:precommit
```

To run one file or one test case:

```bash
npx vitest run src/tools/get-book-by-id/index.test.ts
npx vitest run -t "should return book details when given a valid OLID"
```

### Releasing

Releases are automated. Pushing a `v*` tag triggers
[`publish-mcp.yml`](.github/workflows/publish-mcp.yml), which runs the checks, publishes the package
to npm, registers the new version with the MCP Registry, and then creates a GitHub Release using
that version's `CHANGELOG.md` section as the notes. Both npm and the registry authenticate over
GitHub OIDC, so there are no publishing secrets to manage.

`package.json`'s `version` is the single source of truth. `npm version` derives everything else from
it via a `version` lifecycle hook, so a release is one command:

```bash
npm version patch   # or minor / major
git push --follow-tags
```

That single command bumps `package.json`, rewrites `server.json` to match, promotes the changelog's
`## [Unreleased]` heading to the new version and today's date, and commits the lot under one tag.

Two things to know before you run it:

- **Write your changelog entries first.** They go under a `## [Unreleased]` heading in
  [`CHANGELOG.md`](CHANGELOG.md) as you merge work. `npm version` fails if that heading is missing,
  rather than releasing something undocumented. If it does fail, undo the partial bump with
  `git restore --source=HEAD --staged --worktree package.json package-lock.json server.json`.
- **The working tree must be clean**, and the pre-commit hook (lint + full test suite) runs inside
  `npm version`.

CI re-asserts that the tag, `package.json`, `server.json` and `CHANGELOG.md` all agree before
anything is published — see `scripts/assert-release-consistency.mjs`. The same check runs on pull
requests that touch those files.

#### `npm version` is not a retry

Once it prints the new tag, the commit and tag exist and the release is done locally — the next step is
`git push --follow-tags`, **not** running `npm version` again. A second run attempts the *next*
version, and will fail on the missing `## [Unreleased]` heading (which the first run consumed). That
failure is safe by design, but it leaves `package.json`, `package-lock.json` and `server.json`
bumped and uncommitted. Undo with:

```bash
git restore --source=HEAD --staged --worktree package.json package-lock.json server.json
```

#### If the publish workflow fails

Re-running the job from the Actions tab only helps for a transient failure. GitHub runs the workflow
**as it existed at the tagged commit**, so a bug in the workflow itself or in `server.json` cannot be
fixed by a re-run — the fix has to be in the commit the tag points at.

Nothing is published until the workflow reaches its npm step, so if it failed before then, the
version is still free and you can move the tag:

```bash
# fix the problem on main and commit it first
VERSION="$(node -p "require('./package.json').version")"

git push origin ":v${VERSION}"            # delete the remote tag e.g. git push origin :v1.0.3
git tag -d "v${VERSION}"                  # delete it locally
git tag -a "v${VERSION}" -m "${VERSION}"  # re-tag at the fixed commit
git push origin "v${VERSION}"
```

The fix commit must leave `package.json` on that same version, or the consistency check will reject
the tag. If npm *did* already publish, do not reuse the version — that release is immutable. Bump to
the next patch instead; the guarded npm step means a re-run skips what already succeeded.

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up the project and submit a pull request.

## License

[MIT](LICENSE.md)

## Acknowledgments

- [Open Library API](https://openlibrary.org/developers/api)
- [Model Context Protocol](https://github.com/modelcontextprotocol)
