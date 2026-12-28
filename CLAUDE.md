# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
nvm use                  # Node is pinned in .nvmrc (v22.23.4)
npm run build            # tsc -> build/, then chmod +x build/index.js
npm run watch            # tsc --watch
npm test                 # vitest in watch mode
npm run test:precommit   # vitest run (single pass) — what CI and the pre-commit hook use
npm run lint             # eslint src scripts
npm run lint:fix
npm run format           # prettier --write src/**/*.ts
npm run inspector        # MCP Inspector against build/index.js (build first); 2026-07-28 era, falling back to the 2025 handshake
```

Run a single test file or case:

```bash
npx vitest run src/tools/get-book-by-id/index.test.ts
npx vitest run -t "should return book details when given a valid OLID"
```

`vitest.config.ts` sets two things:

- `exclude` adds `build/**` to the defaults. Without it, `tsc` compiles the `.test.ts` files into `build/`, Vitest collects those copies alongside the sources, and every test runs twice locally — against stale compiled output, since `tsc` never removes artifacts for deleted source files. Collection is otherwise the Vitest default: `src/**/*.test.ts` plus the release scripts' `scripts/*.test.mjs`.
- `silent: "passed-only"` hides console output from passing tests. The handlers `console.error` in their catch blocks, so the error-path tests otherwise bury the results under stack traces. **Consequence:** a `console.log` added to debug a *passing* test prints nothing. Make the test fail, or run that file with `--silent=false`.

The husky pre-commit hook runs `lint-staged` (eslint --fix + prettier) followed by the **full** test suite, so commits are slow but pre-verified.

## Architecture

An MCP stdio server wrapping the Open Library HTTP API. Three layers:

**`src/index.ts`** — `createServer`, a factory returning an `McpServer`. Builds the two `axios` clients via `createOpenLibraryClients`, then registers every tool in `TOOLS` with `registerTool`, passing its zod schema as `inputSchema`; the SDK lists the tools, validates arguments and dispatches calls. It declares `tools: { listChanged: false }` because the list never changes, where `McpServer` would otherwise advertise `true`. Reads its version at runtime from `../package.json` relative to `import.meta.url` (resolves to the package root from `build/index.js`). The `main()` call is gated on `isMainModule(import.meta.url)` so importing the module in tests doesn't start a transport. `main()` hands the factory to `serveStdio`, which serves both 2025-era clients (`initialize` handshake) and 2026-07-28 clients; connecting a server straight to a `StdioServerTransport` would serve 2025-era clients only. `main()` also owns the `SIGINT` handler: the factory deliberately installs no process-wide listener, because the suite builds a server per test and those listeners accumulate (`src/index.test.ts` asserts construction adds none).

The SDK is v2 (`@modelcontextprotocol/server`). `src/index.test.ts` drives a real `createServer()` through the v2 client (`@modelcontextprotocol/client`, a devDependency) over `InMemoryTransport`, so the boundary tests exercise the SDK's own validation and dispatch rather than a mock of it.

**`src/tools/<tool-name>/`** — one directory per tool, each with `index.ts` (handler, zod arg schema, and the exported `ToolDefinition`), optional `types.ts` (Open Library API response shapes), and `index.test.ts`. `src/tools/registry.ts` collects the definitions into `TOOLS`; `src/tools/index.ts` re-exports everything.

**`src/utils/`** — `http.ts` (client factory; User-Agent and 15s timeout), `errors.ts` (`isNotFound`, `isTimeout`, `describeError`, `toErrorResult`, `toToolError`), `results.ts` (`textResult`, `errorTextResult`, `jsonResult`), `search.ts` (shared `/search.json` projection, paging and language schemas, and `emptySearchResult`, which tells an offset past the last match apart from no matches), `covers.ts` (cover existence check), `works.ts` (work key schema, bare-key and cover helpers, redirect-aware `fetchWork`). `src/test-support/` holds test-only helpers — `axiosErrorWithStatus`, the one place the shape of an axios failure is constructed, and `fakeClients`/`jsonBody`, which fake the `api` client by URL (an unrouted URL answers 404) and parse a `jsonResult`; `invokeTool`, which parses arguments with a tool's schema and calls its handler as the SDK does (its `args` are typed from the schema, so a misspelt key fails to compile); and `schemaIssues`, which lists a schema's rejections as `path: message`.

Every handler is a `ToolHandler<typeof Schema>`: `(args, clients: OpenLibraryClients)`, where `args` is the schema's parsed output — already validated by the SDK, with defaults applied — and `clients` is `{ api, covers }` — `api` is based at `https://openlibrary.org`, `covers` at `https://covers.openlibrary.org`. Each tool is built with `defineTool` (`src/tools/types.ts`), which checks the handler against its own schema. `TOOLS` is a plain `ToolDefinition[]`, which widens each tool's type so `createServer` can register every tool in one loop.

### Tool schemas are generated from zod

A tool's input contract is declared **once**, as a zod object schema. The SDK publishes it in `tools/list` through zod's own JSON Schema conversion (`io: "input"`, draft 2020-12, with a `$schema` key), and validates every call against it before the handler runs. A rejected call comes back as an `isError` result reading `Input validation error: Invalid arguments for tool <name>: <path>: <message>`. Two things to know:

- **`.refine()` is enforced but not published.** The SDK validates with the full schema, so a cross-field rule (like `search_books` requiring at least one criterion) does reject bad calls, but JSON Schema cannot express it. Repeat it in the tool's `description`, or clients never learn about it up front.
- **A transform hides the accepted values.** The published schema is the *pre*-transform input, so a `z.string().transform(...).pipe(z.enum([...]))` would publish a bare `{type: "string"}` and lose the enum. Declare the accepted values directly, as `get_book_by_id`'s lowercase-only `idType` enum does.

Adding a tool means two edits: a new directory under `src/tools/`, and an entry in `TOOLS` in `src/tools/registry.ts`. `src/index.test.ts` derives its assertions from `TOOLS`, so the only test change is refreshing the schema snapshot with `npx vitest run -u`.

### Error convention

The rule comes from the spec's `CallToolResult.isError` docs: errors originating from a tool "SHOULD be reported inside the result object, with `isError` set to `true`, *not* as an MCP protocol-level error response. Otherwise, the LLM would not be able to see that an error occurred and self-correct." Only failures in *finding* a tool stay protocol-level.

So: **the only protocol-level error is the SDK's `InvalidParams` (-32602, `Tool <name> not found`) for an unknown tool name**. Everything else is a returned `CallToolResult`, including arguments that fail the schema, which the SDK turns into an `isError` result before the handler runs.

Handlers may still `throw`. The callback `createServer` registers wraps every handler call and converts anything thrown into a tool error via `toToolError`, which logs it and reports `Unexpected error in <tool>: <message>`; the SDK would also catch the throw, but it returns the bare message and logs nothing. That catch is the backstop for unexpected exceptions, so a bug in a handler is logged and reported under the tool's name. Tool unit tests call each tool through `invokeTool`, and test its rejected inputs as a table against its schema (with `schemaIssues` where the exact message matters), while `src/index.test.ts` asserts the SDK's `isError` result at the boundary.

Use the helpers rather than hand-rolling results: `textResult` for an ordinary empty/negative result (no `isError` — "no books found" is a valid answer), `errorTextResult` for a tool-specific failure message (a 404 for a named key), and `toErrorResult(error, toolName)` inside a handler's `catch` for anything thrown by axios. `toErrorResult` logs and produces `Open Library API error: <status> <reason>`; all failure results set `isError: true`.

The line between the first two is *searching* versus *naming*: a search that matches nothing is a valid answer (`textResult`), while an identifier that resolves to nothing is a failed lookup (`errorTextResult`). `get_book_by_id` is the case to watch, because `/api/volumes/brief` reports a miss two ways — a 404, and a 200 carrying an empty `records` object — and both have to be flagged the same way or one logical outcome comes back with two different shapes.

### Cover existence checks

`resolveCoverUrl` (`src/utils/covers.ts`) is shared by `get_book_cover` and `get_author_photo`. It relies on axios's default behaviour of rejecting non-2xx responses:

- `?default=false` makes the covers service answer **404** instead of serving a blank placeholder, so a 404 is the "no image" answer — `textResult`, no `isError`.
- An image that exists answers **302** at the origin and resolves to **200** once axios follows the redirect to the Internet Archive, so the handler never observes the redirect itself.
- Every other status is a genuine failure and must surface as an error.

**Do not pass `validateStatus: () => true` here.** It resolves every status, which collapses the third case into the first: a 429 or 500 would be reported as an existing image on the strength of a request that never succeeded. `src/utils/covers.test.ts` asserts the request config carries no `validateStatus`, because that config — not the response handling — is where the bug lives.

### The search projection

`src/utils/search.ts` holds the one projection both `search_books` and `get_book_by_title` use — `SEARCH_FIELDS` (the `fields=` list) and `toBookInfo`. Change it and both tools change together.

**ISBNs come from the nested `editions` sub-query (`editions`, `editions.key`, `editions.isbn`), never the top-level `isbn` field.** This is the trap here, because `fields=isbn` looks like the obvious answer. It returns *every* edition's ISBN for the work — 6,113 for Pride and Prejudice — taking a 10-result page from ~2.7KB to ~97KB, and the resulting list is incoherent: unrelated printings in different languages, none of which is "the" ISBN. The `editions` block instead returns a single edition with its own identifiers, bounded regardless of how many editions exist, and tracks the query (search by ISBN and you get back the edition that matched). `src/utils/search.test.ts` asserts `SEARCH_FIELDS` does not contain `isbn`.

Open Library does not format ISBNs consistently within that field — `9780425038918`, `978-84-667-4056-8` and `9 780198 319207` all occur. `normaliseIsbn` strips separators before the length test, because a hyphenated ISBN-10 is also 13 characters and would otherwise be misfiled as an ISBN-13.

### Searching inside books

`search_inside` wraps `/search/inside.json`, whose behaviour differs from the other endpoints:

- **A failed search answers 200** with `{ "error": "Unable to query search engine" }` and no `hits`. The handler must report that as `isError`, or an outage reads as "no matches".
- **It is slow** (11-13s for successful calls when the tool was written), so the request overrides the shared 15s timeout with 30s. A timeout is reported as unavailable, like the error body.
- **A hit has no `edition` when its scan is not linked to an Open Library edition.** These are kept, without keys, because `num_found` counts them.
- **`all_words_fallback: true`** means the exact phrase was not found and the hits match only its separate words. It is passed on as `note`.
- **Words hyphenated across printed lines break exact phrases.** Both scans of *Invisible Cities* index "expunged" as `ex- punged`, so a quote containing it finds only books quoting Calvino. The tool description therefore suggests retrying with shorter fragments. Scan downloads (`meta_downloads`) are not returned, because they do not identify the original.

The page at `/dev/docs/api/search_inside` documents a different API, for searching within one known archive.org scan.

### Works and redirects

`get_work` and `get_work_editions` share `src/utils/works.ts`. Two things about Open Library's work records drive it:

- **A merged work is not an HTTP redirect.** `/works/OL45883W.json` answers **200** with `type: { key: "/type/redirect" }` and a `location`, so axios never follows it. `fetchWork` detects a redirect **only on `type.key`, never on the presence of `location`** — the canonical `OL45804W` carries a stray `location` pointing back at `OL45883W`, so keying on `location` would loop. It follows at most one hop, and anything that is not `/type/work` after it is not found.
- **`/works/{key}/editions.json` answers 404 for a redirected key**, so a 404 there does not mean the work is missing. `get_work_editions` falls back to `fetchWork` and retries once under the canonical key.

`work_key` accepts both `OL45804W` and `/works/OL45804W` (the form the search tools emit). The optional prefix lives in the schema's regex rather than a transform, so the published `pattern` admits both; handlers strip it. Every key the two tools emit is bare and goes straight to the tool that takes it: an `edition_key` to `get_book_by_id` as an `olid`, an author `key` to `get_author_info`, and `work_key` back to `get_work` or `get_work_editions`.

`get_work` takes author names from one `/search.json?q=key:/works/<key>` request and degrades to keys if that request fails. Names are matched to the work's authors by key, and only when the doc's `author_key` and `author_name` arrays are the same length: upstream drops malformed keys from `author_key` but not their names, so a positional zip of unequal arrays would put names on the wrong authors. Work records also hold authors in a legacy `{ author: "/authors/OL…A" }` string form, which is read alongside `{ author: { key } }`. It reports no edition count, because the search index's `edition_count` can disagree with the editions endpoint (`OL921881W`: 0 against 3); `get_work_editions`' `num_found` is the authoritative total.

### Tool metadata

`ToolDefinition` carries a required `title` (human-readable display name) and optional `annotations`. All ten tools use the shared `READ_ONLY_LOOKUP` constant (`readOnlyHint: true, openWorldHint: true`) from `src/tools/types.ts`, which may allow clients to skip their confirmation prompt. Annotations are only *hints* — the spec has clients treat them as untrusted unless the server is trusted, so auto-approval is the client's decision, not something this server can assert. `destructiveHint` and `idempotentHint` are only meaningful when `readOnlyHint` is false, so they are deliberately omitted.

### ESM / module resolution

`"type": "module"` with `moduleResolution: nodenext`. Relative imports must carry the `.js` extension even in TypeScript source (`./types.js`, `./tools/index.js`).

## Lint

The flat config in `eslint.config.mjs` is what runs; `.eslintrc.json` is a leftover legacy config that ESLint 9 ignores. The rule that trips up most edits is `import/order`: builtin → external → internal → parent → sibling → index → object → type, alphabetised case-insensitively, with a blank line between groups.

## Releasing

`package.json`'s `version` is the single source of truth. A release is `npm version patch|minor|major` then `git push --follow-tags`. The `version` lifecycle hook rewrites `server.json` and promotes the `## [Unreleased]` CHANGELOG heading, so **changelog entries must be written under `## [Unreleased]` before bumping** or the command fails.

`npm version` is not idempotent — re-running it after a successful bump attempts the *next* version and leaves the manifests dirty. Recovery, the tag-move procedure when the publish workflow fails, and the full pipeline description are in README.md's Releasing section.

`scripts/assert-release-consistency.mjs` enforces that the git tag, `package.json`, `server.json` (both `version` and `packages[0].version`/`identifier`) and `CHANGELOG.md` all agree; it runs in the publish workflow and on PRs touching those files.
