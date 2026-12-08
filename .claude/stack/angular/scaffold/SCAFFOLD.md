# SCAFFOLD.md: building T-01

The scaffolder follows these steps in order, inside the T-01 worktree, then builds the
project part of T-01's Plan entry. Every command runs from the worktree root, which is
`<root>` below. `<kit>` is `<root>/.claude/stack/angular/scaffold`. Don't edit anything
under `.claude/`.

The kit files are copied **verbatim**. If one seems wrong for this project, don't change
it; report it under Deviations & decisions.

## 1. `ng new` into a temporary folder

```bash
mkdir -p .scaffold-tmp
cd .scaffold-tmp && npx -y @angular/cli@22 new <name> --directory app --ssr=false --style=css \
  --package-manager=npm --ai-config=none --skip-git --skip-install --defaults
```

`<name>` is the repository name in kebab case. `--ai-config=none` is required: any other
value writes a `CLAUDE.md` or `.mcp.json` over the template's. The temporary folder is
`<root>/.scaffold-tmp/`, inside the worktree and gitignored, so every move stays in the
project and needs no permission prompt.
Run `ng new` from inside it with a relative `--directory`: `ng new` treats an absolute
`--directory` as relative to the current folder.

Every command in this file is on `.claude/settings.json`'s allow list, or is a file
command (`mkdir`, `cp`, `mv`, `rm`) inside the worktree, which your `acceptEdits` mode
allows. Don't reach for other commands: in a background agent each would stop at a
prompt in the `/build` tab.

## 2. Move its files to the root

- Move everything from `.scaffold-tmp/app` into `<root>`, dotfiles included, except
  `README.md`, `.vscode/`, `.gitignore` and any `.prettierignore`. The template's own
  `.prettierignore` and `.vscode/settings.json` at the root stay as they are: they keep
  Prettier and the editor off `specs/` and the template's files.
- Merge `.scaffold-tmp/app/.gitignore` into `<root>/.gitignore`: keep every template line, add
  the lines it lacks, then add the Playwright outputs: `/playwright-report`,
  `/test-results`, `/blob-report`.
- Check that `<root>` has no new `CLAUDE.md`, `.mcp.json` or `.claude/` change
  (`git -C <root> status`), then delete `.scaffold-tmp/` (`rm -rf .scaffold-tmp`).

## 3. Copy the kit and set up the project

```bash
cp -R "<kit>/." "<root>/" && rm "<root>/SCAFFOLD.md"
```

This overwrites `ng new`'s `.prettierrc`, as it should. The kit has no `.prettierignore`:
the root one is the template's.

Then edit, by hand:

- `tsconfig.json`: add `"noUncheckedIndexedAccess": true` to `compilerOptions`, and
  `{ "path": "./e2e/tsconfig.json" }` to `references`. Leave `ng new`'s strict settings
  as they are, and don't add `exactOptionalPropertyTypes`.
- `angular.json`: under `projects.<name>.architect.serve`, add
  `"options": { "proxyConfig": "proxy.conf.mjs" }`.
- `package.json` scripts (keep `ng`, `build` and `watch`):

  | Script | Command |
  |---|---|
  | `start` | `node env-ports.mjs ng serve` |
  | `start:api` | `node mock-api/server.mjs` |
  | `lint` | `prettier --check . && eslint . --max-warnings 0` |
  | `test` | `ng test --watch=false` |
  | `e2e` | `playwright test` |

- `package.json` `packageManager`: `ng new` sets it (`npm@<version>`); check it's there.

The dev dependencies. Two are pinned exactly: `json-server` (`0.17.4`, R-MOCK-05) and
`@playwright/test` (the version in `ci.yml`'s `mcr.microsoft.com/playwright:v<version>-noble`
image tag, which must match):

```bash
npm install --save-dev --save-exact json-server@0.17.4 @playwright/test@<version from ci.yml>
npm install --save-dev husky lint-staged eslint @eslint/js typescript-eslint angular-eslint \
  @eslint-community/eslint-plugin-eslint-comments @types/node@^<the major in .nvmrc> \
  @vitest/coverage-v8@^<the major of the installed vitest>
```

`@types/node` follows `.nvmrc`, not the newest Node. `@vitest/coverage-v8` must have the
same major as `vitest` (`npm ls vitest`). npm may warn
that some dependencies' install scripts wait for approval (`allow-scripts`); leave them
unapproved, since nothing in the kit needs them.

## 4. Install and wire the tools

```bash
npm install
npx husky init
cp "<kit>/.husky/pre-commit" "<kit>/.husky/pre-push" .husky/
npx playwright install chromium
```

`husky init` adds the `prepare` script and overwrites `.husky/pre-commit` with
`npm test`; the `cp` puts the kit's hook files back. Check `.husky/pre-commit` holds
`lint-staged`.

## 5. Folder skeleton, routes and tokens

- Folders: `src/app/core/`, `src/app/shared/` and `src/app/features/<feature>/`, one
  feature per screen area in the Spec's requirements (e.g. `DASH` → `features/dashboard/`),
  unless the Spec's architecture ACs name another layout.
- A **"Not built" page**: `src/app/shared/not-built/not-built.ts`, a standalone component
  showing "Not built yet" and the feature name from the route's `data.feature`.
- An **empty lazy route per feature**: `src/app/features/<feature>/<feature>.routes.ts`
  exports `routes` with one entry, `{ path: '', component: NotBuilt, data: { feature: '<Feature>' } }`.
  `app.routes.ts` lazy-loads each with `loadChildren`, at the path the Spec gives (or the
  feature name), redirects `''` to the Spec's default route, and sends `**` to the
  default route too.
- `app.config.ts`: `provideRouter(routes, withComponentInputBinding())` (so the "Not
  built" page gets `feature` from route data) and `provideHttpClient()` (the fetch
  backend is the default in Angular 22; `withFetch()` is deprecated and fails lint).
- Replace `ng new`'s welcome page: `app.html` holds `<router-outlet />` only, `app.ts`
  drops the `title` signal, and `app.spec.ts` checks the shell renders a router outlet.
- `main.ts` as `ng new` writes it fails the strict lint rules. Write the `catch` as
  `.catch((err: unknown) => { console.error(err); })`.
- `src/styles/tokens.css`: one CSS custom property on `:root` per row of the Spec's token
  table, named from the token (`color.surface` → `--color-surface`), with the value
  exactly as the table gives it (lengths in `px`). A token without a value (e.g. an
  unknown font) is a comment naming the token and its Open Question or Decision.
  Add `src/styles/tokens.css` to `angular.json`'s build `styles`, before `src/styles.css`.
- `e2e/app.spec.ts`: one placeholder test that loads the default route and sees the
  "Not built" page, and one test per token row asserting the custom property with
  `expectCssVariable` from `e2e/support/tokens.ts`.

Then run `npx prettier --write .` once, so `ng new`'s files match the kit's format. The
kit files are already in that format, so they stay verbatim.

## 6. The project part

Build the **This project adds** part of T-01's Plan entry. For the Mock API (when the
Plan entry has one):

- `mock-api/seed.json`: every resource in the Spec's Data Contract, fixed and committed,
  with no runtime generators. More rows than a page holds; at least one row for every
  status or enum value the Spec names; a record that triggers each empty state; fixed
  dates.
- `mock-api/server.mjs`: fill in the marked custom-endpoints block with every non-CRUD
  endpoint, with the response shape and status codes the Spec gives. Change nothing else
  in the file.

## 7. Check before you push

All of these pass locally:

```bash
npm run lint && npm test && npm run build && npm run e2e
```

`npm run e2e` starts its own Mock API, and fails with "is already used" if one is still
running on `API_PORT`: stop it rather than reuse it. Then check the Plan entry's
**Done when** list. CI runs the same jobs on the PR; a full run takes about 1.5 minutes.
