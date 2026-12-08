# House rules: Angular

`CLAUDE.md` imports this file. These rules hold for the app's code, tests and config, from T-01 on.

## Before writing code

The stack's developer skill is `angular-developer`: consult it before writing Angular code, together with the `angular-cli` MCP's `get_best_practices` tool. The building agents have the skill preloaded; a main session loads it with the Skill tool.

## The app

- **Angular 22:** standalone components, zoneless change detection, signals for state, strict TypeScript (`ng new`'s strict defaults plus `noUncheckedIndexedAccess`).
- **npm only:** `npm install`, `npm ci` and `npx`, with `package-lock.json` committed.
- **Dependencies:** add each with `npm install`, which records a caret range and locks it in `package-lock.json`. Two are pinned exactly, and change only through a Spec change: `json-server` at `0.17.4`, and `@playwright/test` at the version in `ci.yml`'s Playwright image tag.

## Tests

- **Vitest** for unit tests (`npm test`), **Playwright** for e2e (`npm run e2e`).
- **Test names cite AC IDs:** each test name starts with the IDs of the ACs it covers, as in `it('AC-DASH-02 lists the latest five policies', …)`. `ac-trace` and the done check find tests by these IDs.
- **Red commits type-check:** a failing test compiles against stub signatures, so the red commit passes the pre-push type-check.

## The Mock API

- `mock-api/server.mjs` serves the Spec's Data Contract with json-server `0.17.4`. Query it with json-server v0's syntax: `_page`/`_limit` (with `Link` and `X-Total-Count` headers), `_sort`/`_order`, `_like`, `_gte`/`_lte`/`_ne` and `q`.
- Custom (non-CRUD) endpoints live in the marked block of `mock-api/server.mjs`, registered before the router. T-01 writes them from the Data Contract. Later Tickets use the Mock API and `seed.json` as T-01 left them: a gap in either is a Spec change, so report it as `Blocked on: spec`.
- App code calls the relative base `/api`, which the dev server proxies to the Mock API. Hosts and ports stay out of app code.

## Ports and servers

- In a Ticket worktree, `.env.ports` sets `PORT` (the app) and `API_PORT` (the Mock API). `env-ports.mjs` loads it for the npm scripts and Playwright.
- Start servers with the npm scripts only: `npm start` and `npm run start:api`. `npm run e2e` starts and stops its own. The MCP's `devserver.*` and `run_target` tools are denied in `.claude/settings.json`: they start `ng serve` without `.env.ports`, on the main checkout's ports.
