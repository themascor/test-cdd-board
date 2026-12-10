---
plan: underwriting-workbench
version: 5
status: in-review
spec_version: 0.5
approval:
  approved_by: themascor
  approved_at: 2026-12-10
  approved_version: 5
spec_gaps: 0
---

# Plan: Underwriting Workbench

## 1. Summary

40 Tickets in 14 waves; T-01 to T-30 are merged. T-01 scaffolded the app, the Mock API for the whole Data contract with its seed, every route as a lazy page, and every dependency the Plan names (AD-03). Wave 2 laid the foundations: the Tailwind theme, motion and page checks (T-02), translations and lint rules (T-03), the icon set (T-04), and hosting on Render (T-05). Wave 3 added the shared building blocks: toasts, menus and block states (T-06), the generated API client and cached reference data (T-07), the custom select and field errors (T-08), and formatting pipes and badges (T-09). Then came the HTTP interceptors (T-10), the shell (T-11, T-13), the Dashboard (T-12, T-14 to T-20), the Account page (T-21 to T-28) and the policy form (T-29, T-30).

Spec 0.2 adds two things. **Code organisation:** T-34 moves every merged file to the section layout and switches imports to path aliases in one PR (AD-18, AD-19); nothing else touching `src/app/` runs beside it, and every later Ticket builds in that layout. **Account management:** T-35 adds the account endpoints to the Mock API (it touches no app code, so it can run now, beside T-34); T-36 regenerates the client and shows "N/A" for null values; T-37 builds the account form, T-38 the role-based controls and delete, T-39 the routed dialog by role (shared with the policy dialog, AD-21), and T-40 saving. T-31 finishes the policy form in the new layout. The Account page's design pass (T-32) comes after every Account page change.

Spec 0.3 adds four things, all as Follow-up Tickets on merged work (46 Tickets in 18 waves; T-01 to T-32 and T-34 to T-40 are merged). **Readable code:** T-41 adds the lint limits, naming and member-order rules and brings the merged code within AC-CODE-01 – AC-CODE-09 in one PR, with no behaviour change (AD-26, AD-27). Like T-34, it runs alone, and every later Ticket builds under its lint rules. **Layout defects:** T-42 fits the Exposure Distribution labels and bars inside their card; T-43 centres badge icons and adds the badge check to `checkPage`; T-44 adds the card-overflow check and fixes what it finds. The checks find cards and badges by marker attributes (AD-28). **Wide screens:** T-45 puts the header, navigation bar and page content in one centred content column (AD-30). **Route transitions:** T-46 adds the page transition with its skips and fallbacks (AD-29). The README (T-33) comes last, after the move and the cleanup, so its `file:line` links point at the final paths.

Spec 0.4 adds two things, again as Follow-up Tickets (54 Tickets in 21 waves; T-01 to T-32 and T-34 to T-46 are merged). **Section overlap:** T-47 adds the section-overlap check and the stretched-data helper to the e2e support, proven on fixtures only, so `main` stays green (AD-36, AD-39). T-48 (Account page) and T-49 (Dashboard) then run side by side: each turns its page's fixed section heights into minimum heights (AD-32) and runs the check on its page, with the seed and with stretched data. **PWA:** T-50 adds Angular's service worker, the production-build e2e run `npm run e2e:pwa` and its CI step (AD-33, AD-37). T-51 makes the app installable with the "UW" icon set (AD-35). T-52 adds the offline state, the offline banner and the offline-disabled control (AD-38), and T-53 puts that control on every write action. T-54 adds the new-version prompt (AD-34). Only T-50 adds a package (AD-31). The README (T-33) still comes last.

Spec 0.5 adds loading skeletons, again as Follow-up Tickets (58 Tickets in 22 waves; T-01 to T-54 are merged). T-55 rebuilds the shared skeleton in `data-state` with its two shapes and the shimmer (AD-42), adds the reduced-motion signal (AD-41), and adds the slowed-API helper and the skeleton check to the e2e support, proven on fixtures only, so `main` stays green (AD-40). T-56 (Dashboard, where the Work Queue gains its block states) and T-57 (Account page, with the `@defer` placeholders) then run side by side: each gives its loading sections their shape and marker and runs the skeleton check on its page. T-58 brings the README's traceability table up to date.

## 2. Architecture decisions

- **AD-01** (asked): Hosting is one Render web service, declared in a committed `render.yaml` (free plan, auto-deploy from `main`). `hosting/server.mjs` serves the production build from `dist/` with an `index.html` fallback for deep links, starts `mock-api/server.mjs` unchanged as a child process on an internal port, and proxies `/api` to it, so the app keeps its relative `/api` base and one origin. The human connects the repo once (Render → New → Blueprint); the URL follows from the service name in `render.yaml`. The free instance sleeps when idle, and the Mock API resets on every start; the README says both.
- **AD-02** (asked): Icons are cut from the designs: each distinct icon's vector paths in `DASHBOARD.svg` and `ACCOUNT GENERAL.svg` become one file `public/assets/icons/<name>.svg` (24 × 24 viewBox, `currentColor` fill or stroke). A line of business the designs draw no icon for uses the drawn icon closest in meaning, recorded in the line-to-icon map.
- ~~**AD-03** (agent: one owner for `package.json`, so parallel Tickets never conflict in the lockfile): T-01 installs every dependency the Plan uses with `npm install` (caret ranges): `@angular/cdk`, `@ngx-translate/core`, `@ngx-translate/http-loader`, `tailwindcss`, `@tailwindcss/postcss`, `postcss`, `@fontsource/manrope`; dev: `ng-openapi`, `@testing-library/angular`, `@testing-library/user-event`, `@axe-core/playwright`. After T-01 only T-07 edits `package.json` (its two scripts). A Ticket that needs another package says so as a Deviation instead of adding it.~~ superseded by AD-31
- **AD-04** (agent: AC-I18N-02 fixes one translation file that every UI Ticket adds to): `public/assets/i18n/en.json` is shared. Each Ticket adds keys only under its own namespaces: `common.*` (T-06, T-08, T-09), `errors.*` (T-10), `shell.*` (T-11, T-13), `comingSoon.*` (T-11), `dashboard.<section>.*` and `account.<section>.*` (the section's Ticket), `policy.*` (T-29 to T-31). It isn't listed in any Ticket's Areas; a rebase conflict in it is resolved by keeping both sides.
- ~~**AD-05** (agent: parallel section Tickets share one page template): the page frames (T-12 for the Dashboard, T-21 for the Account page) lay down one slot per section: a comment `<!-- slot: <section> -->` inside a fixed-size placeholder whose size comes from the section's Design Region crop. A section Ticket replaces only its own slot and changes nothing else in the page component. On the Account page, the slots for Account Details, Communication and the Policies table sit inside the `@defer` blocks of AC-PERF-01.~~ superseded by AD-32
- ~~**AD-06** (agent: AC-STATE-01 asks for feature-scoped signal state): a store is an `@Injectable()` class without `providedIn`, holding signals, provided in `providers` of the section component that owns the state (the account page component for account-wide data). Server data enters through `rxResource` or `toSignal` over the generated client; queries driven by user input go through one `switchMap` pipeline per store. Query-param state is read from and written to the router by the store, never by templates.~~ superseded by AD-20
- **AD-07** (agent: AC-DATA-02 forbids hand-written HTTP): components and stores reach the Mock API only through the generated services in `src/app/api/generated/`, or through `src/app/core/data/` for the cached resources of AC-DATA-09. `HttpClient` is used directly only by the interceptors and by the icon component (for `/assets/icons/`).
- **AD-08** (agent: the flagged ng-openapi setup): `openapi.yaml` sits at the repo root (OpenAPI 3.1) and `ng-openapi.config.ts` writes the client to `src/app/api/generated/`. `npm run generate:api` regenerates and formats the output with Prettier; `npm run check:api` regenerates into a temporary folder and fails when it differs from the committed folder. CI's `build` job runs `npm run check:api` before `npm run build`, keeping the job's name. ESLint ignores `src/app/api/generated/`. The client's base path, `/api`, is provided in `app.config.ts`.
- **AD-09** (agent: the flagged Tailwind setup): Tailwind CSS v4 through PostCSS (`.postcssrc.json` with `@tailwindcss/postcss`). `src/styles/theme.css` maps every token in `src/styles/tokens.css` into Tailwind's `@theme` (`--color-*`, `--radius-*`, `--font-sans`) and adds the motion values: `--ease-soft: cubic-bezier(0.22, 1, 0.36, 1)` and durations of 150, 200 and 300 ms. `tokens.css` stays the only place a token value is written. Manrope comes from `@fontsource/manrope`, with only the weights the designs use.
- **AD-10** (agent: the flagged raw-string check): a local ESLint plugin in `eslint-rules/` reports, in templates, any text node with letters and any literal `placeholder`, `aria-label`, `title` or `alt` attribute that doesn't go through `translate`. String literals shown to users from TypeScript are a review item.
- **AD-11** (agent: AC-ARCH-05 with AC-A11Y-03): `<app-icon name="…" />` loads `/assets/icons/<name>.svg` once per name (cached), inlines it with `aria-hidden="true"` and `focusable="false"`, and inherits `currentColor`. An icon-only button carries the translated `aria-label` itself. The line-to-icon map is configuration in `src/app/shared/models/line-icons.ts`.
- **AD-12** (agent: AC-DATA-04 to AC-DATA-08 need a fixed order and opt-outs): the interceptors act only on URLs under `/api`. Their order, outermost first: correlation ID, error toast, retry, authorization, `If-Match`. So one ID covers every retry, and the toast comes only after the last try. Opt-outs and inputs are `HttpContext` tokens in `src/app/core/http/`: `SKIP_ERROR_TOAST` (AC-ACCT-01, AC-POL-08, and the optimistic writes that show their own toast), and `RESOURCE_VERSION`, which the caller sets and the `If-Match` interceptor sends. The retry delays come from an injection token, so tests run them at 0 ms.
- **AD-13** (agent: an AC whose only Verify is `visual` still needs a test that names it): such an AC (AC-DASH-21, AC-ACCT-23) is cited by an e2e test at 1920 px that asserts each of its Design Regions' container rectangles within 2 px of the crop, and their colours and radii with `e2e/support/tokens.ts`. Both the implementer and the reviewer judge the rest with `visual-check`. An AC with `unit, visual` is cited by its unit test and judged by `visual-check` for its regions.
- **AD-14** (agent: DEC-02 welcomes Angular Testing Library): component unit tests use Vitest with `@testing-library/angular` and `@testing-library/user-event`; HTTP is faked with `HttpTestingController`, and e2e failures with Playwright's `page.route`. `src/testing/` holds the shared test providers, including translations loaded from the real `en.json`, so tests assert the English text the Spec names.
- **AD-15** (agent: AC-UI-02 with DEC-18 and DEC-10): menus use `@angular/cdk/menu`, the policy dialog `@angular/cdk/dialog`, the filter panels and the select `@angular/cdk/overlay`, keyboard handling `@angular/cdk/a11y` key managers, and the Work Queue rows `@angular/cdk/scrolling`. Neither `@angular/aria` nor Angular Material is used.
- **AD-16** (agent: AC-SHELL-05 and AC-ACCT-05 scroll to targets on a page): T-01 enables `withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' })`. The Accounts tab and the breadcrumb link to `/dashboard#my-accounts`, and the My accounts card has `id="my-accounts"`. The Winnability panel has `id="winnability"` and `tabindex="-1"`, so "See all factors" can focus it.
- **AD-17** (agent: AC-A11Y-01 allows one `h1` per page): the header greeting is the `h1` on `/dashboard` only. Elsewhere it renders as a paragraph, and the page's own title is the `h1`.
- ~~**AD-18** (agent: the flagged move of the merged code, notes.md code organisation §4): T-34 moves every merged file to the layout of AC-ARCH-08 – AC-ARCH-14 in one PR, with `git mv`, changing no behaviour and no test name. Every Ticket after it builds in that layout from the start. A dialog and the form it holds sit side by side in the `components/` folder of the section that opens them: `policies-table/components/policy-dialog/` and `policy-form/`, and `my-accounts/components/account-dialog/` and `account-form/`, matching where AC-MANAGE-17 puts the account form. A file that is neither a component nor a model follows AC-ARCH-13 and AC-ARCH-04: helper functions go in `<name>.utils.ts`, constants in `<name>.constants.ts`, and types in `models/`.~~ superseded by AD-26
- **AD-19** (agent: the flagged alias resolution and import lint rule): the aliases of AC-ARCH-15 are defined once, as `compilerOptions.paths` in the root `tsconfig.json`, without `baseUrl`. `tsconfig.app.json`, `tsconfig.spec.json` and `e2e/tsconfig.json` extend it and don't redefine `paths`, so `ng build`, the `@angular/build:unit-test` runner and Playwright all read the same map. `eslint.config.js` adds core `no-restricted-imports` with two `regex` patterns: one for any path that starts by climbing three or more levels, `^(\.\./){3,}` (AC-ARCH-17), and one for a relative path that reaches into a `core/`, `shared/`, `features/` or `api/` folder (AC-ARCH-16). The rest of AC-ARCH-16 is a review item. Only spec files import `@testing/*`.
- **AD-20** (agent: AC-ARCH-09 keeps stores out of page components, and a routed dialog opens outside its section's injector): a store is an `@Injectable()` class without `providedIn`, holding signals. A store only its section uses is provided in `providers` of the section component. Two kinds are provided in the feature route's `providers` instead, and stay feature-scoped (AC-STATE-01): a store several sections read (the account store), and a store a routed dialog writes through (the policies-table store, the My accounts store), which the section component injects from there. Server data enters through `rxResource` or `toSignal` over the generated client; queries driven by user input go through one `switchMap` pipeline per store. Query-param state is read from and written to the router by the store, never by templates. Migrate: T-34 (the account store), T-31 (the policies-table store), T-39 (the My accounts store).
- **AD-21** (agent: AC-MANAGE-02 styles the account dialog like the policy dialog, and AC-ARCH-10 puts what two features use in `shared/`): the route-driven dialog of T-30 becomes one shared module in `src/app/shared/components/routed-dialog/`, together with the dialog panel's styling. This is `PolicyDialogRouting`: it opens the dialog while the router is at a route whose `data` names it, closes it when the route is left, sends Cancel, Escape and the backdrop back, and restores focus. Each use gives it the data key, the dialog component, how to load the record (or no record) and the URL to go back to. T-39 extracts it, moves the policy dialog onto it with AC-POL-02's tests unchanged, and builds the account dialog on it. The delete dialog has no route (AC-MANAGE-12): it opens the CDK dialog directly, with the same panel styling.
- **AD-22** (agent: the policy and account form routes need the same role check, DEC-09): `src/app/core/auth/` exports a guard factory that takes the redirect target and the toast's translation key. The policy form routes and the account form routes both use it; T-39 builds it and moves `policyRoleGuard` onto it.
- **AD-23** (agent: DEC-46 refetches the shared work queue after a delete, and AC-DATA-09 shares it through `shareReplay`): the cached work queue in `src/app/core/data/` gains a reload. A reload fetches the work queue again and replays the new value to every current and later reader, so the Work Queue tabs and rows and the greeting update without fetching it themselves. T-38 builds it.
- **AD-24** (agent: AC-MANAGE-10, AC-MANAGE-11 and AC-MANAGE-13 change My accounts' rows): every account write (create, update, delete) goes through the My accounts store, as policy writes go through the policies-table store. Dialogs call the store, never the generated service. Update and delete send `RESOURCE_VERSION` (AD-12). Create and update send `SKIP_ERROR_TOAST` and report their errors to the dialog (DEC-44); delete keeps the central error toast.
- **AD-25** (agent: account-management e2e tests share one in-memory Mock API with every other e2e test): an e2e test that creates, edits or deletes an account touches only accounts it created itself (through the UI or `POST /api/accounts`), and deletes them at the end, so the seeded data other tests read never changes.
- **AD-26** (agent: AC-CODE-05 supersedes AC-ARCH-04 and AC-ARCH-13, which AD-18 cited): the layout of AD-18 stands: every merged file is in the section layout of AC-ARCH-08 – AC-ARCH-14, and a dialog and the form it holds sit side by side in the `components/` folder of the section that opens them (`policies-table/components/policy-dialog/` and `policy-form/`, `my-accounts/components/account-dialog/` and `account-form/`). A component, service or store file holds only its class (AC-CODE-05): pure helper functions go in `<name>.utils.ts` beside it, constants in `<name>.constants.ts`, and `interface` and `type` declarations in a `models/` folder; no `types/` folder is used (DEC-59). Migrate: T-41.
- **AD-27** (agent: the flagged member-order rule and the lint limits of AC-CODE-01 – AC-CODE-05): one block in `eslint.config.js` applies the readable-code rules to `**/*.ts` except `**/*.spec.ts` (DEC-56; `src/app/api/generated/` is already ignored, and `mock-api/`, `hosting/`, `scripts/` and `eslint-rules/` hold no TypeScript it covers). Core rules: `max-lines` 250, `max-lines-per-function` 40, `complexity` 10, `max-depth` 3, `max-params` 4, `no-nested-ternary`. `@typescript-eslint/explicit-module-boundary-types` covers exported functions and public methods. `@typescript-eslint/naming-convention` follows DEC-55, telling function-valued module constants (camelCase) from the others (UPPER_CASE) with its `types: ['function']` filter. `@typescript-eslint/member-ordering` orders fields, constructor, public methods (protected counted as public), private methods, and a local rule `member-kind-order` in `eslint-rules/` orders the fields: `inject()`, then state, then `computed()` (DEC-54). A second local rule, `no-declaration-between-functions`, reports a module-level declaration after the first module-level function, and the `no-restricted-syntax` block that keeps types out of component and service files also covers `*.store.ts` and reports module-level functions and non-import constants there. Each local rule has `RuleTester` cases in `src/testing/eslint-rules/`, as T-03's do. A rule may be disabled on one line only with the written reason `eslint-comments/require-description` asks for, and only where the rule can't tell a valid case (a function-valued constant typed through an alias, say).
- **AD-28** (asked): the shared page checks find cards and badges by marker attributes. Every card element carries `data-check="card"` and every badge `data-check="badge"`; `checkPage` measures only marked elements and fails when a checked page has no marked card. T-43 marks the badges and T-44 the cards on `/dashboard` and `/accounts/:id`. A Ticket that later adds a card or a badge to those pages marks it, and review holds it to that.
- **AD-29** (agent: the flagged reduced-motion and unsupported-browser fallbacks of the route transition): `provideRouter` gets `withViewTransitions({ skipInitialTransition: true, onViewTransitionCreated })`, with the callback a function in `src/app/core/navigation/page-transition.ts`. It calls `transition.skipTransition()` when the deepest primary route's component is the same before and after (so query-param changes and the routed dialogs, which are child routes of their page, skip it, DEC-58), or when `prefers-reduced-motion: reduce` matches. Where `document.startViewTransition` is missing, the router already navigates without a transition, so no fallback code is written; e2e removes it with `page.addInitScript` to prove that. The CSS sits in `src/styles/page-transition.css`, imported by `src/styles.css`: `:root` gets `view-transition-name: none`, and only the shell's page-content wrapper gets `view-transition-name: page`, so the header and navigation bar aren't captured or animated. `::view-transition-old(page)` and `::view-transition-new(page)` fade and slide up with the motion values of AD-09 (200 ms, `--ease-soft`), on `opacity` and `transform` only.
- **AD-30** (agent: AC-UI-12 with DEC-60): `src/styles/theme.css` adds `--container-content: 1920px` to `@theme`. It is a layout limit, not a design token, so `tokens.css` doesn't change. The shell keeps the `header` element (background and divider) full width, and puts the header's content, the navigation bar's content and the page content each in a wrapper with `mx-auto w-full max-w-content`. The page background (`color.page` with its glow) stays on `body`, which already fills the window. At 1920 px and below the wrappers change nothing, so the design e2e of T-20 and T-32 stay green unchanged.
- **AD-31** (agent: AC-PWA-06 needs `@angular/service-worker`, which AD-03 left to T-01, and one owner per change to `package.json` still keeps the lockfile free of conflicts): T-01 installed the dependencies AD-03 lists. After T-01, only T-07 (its two scripts) and T-50 edit `package.json`. T-50 adds `@angular/service-worker` with `npm install` (caret range) and the `e2e:pwa` script. A Ticket that needs another package says so as a Deviation instead of adding it. Existing code stays: T-01, T-07, T-41 (the packages and scripts already on `main` stay as they are).
- **AD-32** (agent: AC-UI-16 and AC-UI-17 make the design heights a minimum, and AC-PERF-06 keeps them as placeholder heights): the page frames keep one slot per section. A slot's height from its Design Region crop is its `min-height`, never its `height`, and a section component's outer card has no fixed height that would stop it growing. A section keeps an inner scroll container with a fixed or maximum height only where its AC asks for one (DEC-62): the Work Queue rows, the policy cards row, the Policies table body under its sticky header, and wide tables at tablet widths. The section grows to hold that container and its other content. On the Account page, Account Details, Communication and the Policies table stay in `@defer (on viewport; prefetch on idle)` blocks, and each `@placeholder` takes its crop height as its `height` (AC-PERF-06). A section Ticket still changes only its own slot. Migrate: T-48 (Account page), T-49 (Dashboard).
- **AD-33** (asked): the PWA e2e tests live in `e2e/pwa/` and run with their own `playwright.pwa.config.ts`, through `npm run e2e:pwa` (`playwright test -c playwright.pwa.config.ts`). `playwright.config.ts` ignores `e2e/pwa/`, so `npm run e2e` keeps running on the dev server without a service worker. The PWA config's web server is `node scripts/serve-pwa.mjs`. That script runs the production `ng build`, copies `dist/test-cdd-board/browser/` to `tmp/pwa-dist/` (`tmp/` is git-ignored) and starts `hosting/server.mjs` with `HOSTING_DIST` pointing at the copy. It runs on `PORT` and `API_PORT` from `env-ports.mjs`: the two suites run one after the other, so they share the ports. The PWA config uses one worker, Chromium with `serviceWorkers: 'allow'`, and `context.setOffline()` to go offline. Its shared helpers (wait until the service worker controls the page, visit a page and reveal its deferred sections, go offline and back) live in `e2e/pwa/support/`. CI's `e2e` job runs `npm run e2e:pwa` as a step after `npm run e2e` and keeps the job's name.
- **AD-34** (asked): an e2e test makes the service worker report a new version by changing the served copy. `e2e/pwa/support/` exports `deployNewVersion()`, which changes one file that the `app` asset group caches in `tmp/pwa-dist/`. It then regenerates `ngsw.json` there with the `ngsw-config` CLI from `@angular/service-worker` (`ngsw-config tmp/pwa-dist ngsw-config.json /`). The test reloads, because the worker checks for updates on navigation, and waits for `VERSION_READY`. A test that deploys a new version restores the copy when it ends, so the tests after it see the first version.
- **AD-35** (asked): the app icon comes from one source file, `scripts/app-icon/app-icon.svg`. It is a 512 × 512 square in `color.primary-strong` with a bold Manrope "UW" in `color.text-on-primary`, sized to fit inside the central 80 % safe zone. `node scripts/app-icon/generate-icons.mjs` reads the two colours from `src/styles/tokens.css` and loads Manrope 800 from `@fontsource/manrope`. It renders the source in Playwright's Chromium, with rounded corners for the `any` icons and full bleed for the maskable one, and writes `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `apple-touch-icon.png` (180). It packs 16, 32 and 48 px renders into `public/favicon.ico` in plain Node (an ICO header with PNG entries). The outputs are committed, the script runs again only when the source changes, and it adds no package.
- **AD-36** (asked): the section-overlap check finds sections by marker attributes, as AD-28 does for cards and badges. Each section's element on `/dashboard` and `/accounts/:id` carries `data-check="section"` and `data-section="<name>"`, with the section names of AC-ARCH-08 (`portfolio-goals`, `work-queue`, `my-accounts`, `quick-actions` and `market-intelligence`; `account-header`, `needs-attention`, `performance-metrics`, `policy-cards`, `account-status`, `compliance`, `account-details`, `communication` and `policies-table`). The check fails when a checked page has fewer than two marked sections. T-48 marks the Account page and T-49 the Dashboard. A Ticket that later adds a section marks it, and review holds it to that.
- **AD-37** (agent: the flagged PWA build and `ngsw-config.json` sizes, with DEC-69): T-50 writes by hand what `ng add @angular/pwa` would, except its placeholder manifest and icons, which T-51 replaces. In `angular.json`, the production configuration gets `"serviceWorker": "ngsw-config.json"`. In `app.config.ts`, `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' })`. `ngsw-config.json` prefetches the whole App frame on install (AC-PWA-07). Asset group `app` covers `/favicon.ico`, `/index.html`, `/manifest.webmanifest`, `/*.css` and `/*.js`. Asset group `assets` (install and update mode `prefetch`) covers `/assets/**` (icons, translations and images), `/icons/**`, `/media/**` (fonts) and `/*.(svg|png|woff|woff2)`. Data group `api` covers `/api/**` with `strategy: freshness`, `timeout: 3s`, `maxSize: 500` and `maxAge: 1d`. Angular's service worker caches only `GET` requests and passes other methods to the network, so no write is cached or replayed (AC-PWA-09). The default `navigationUrls` stay, so deep links open offline. `hosting/server.mjs` serves `.webmanifest` as `application/manifest+json`. `ngsw.json` and `ngsw-worker.js` have no hash in their names, so they already go out `no-cache`.
- **AD-38** (agent: DEC-67 and DEC-68 make one offline state that the shell and many sections read): `src/app/core/network/` holds `NetworkStatus` (`providedIn: 'root'`), with an `online` signal that starts from `navigator.onLine` and follows the window's `online` and `offline` events. `src/app/shared/directives/offline-disabled/` holds the `[appOfflineDisabled]` directive. While offline it sets `aria-disabled="true"` on its host and stops click, Enter and Space in the capture phase, so the host sends nothing. On hover and focus it shows the tooltip "You're offline. Reconnect to make changes.", through a CDK overlay, as an element with `role="tooltip"` linked by `aria-describedby`. Online it does nothing. The shared list toolbar and menu take an input that puts the directive on "+ New" and on a menu item, so sections don't reach inside them. The offline banner is a shell component under the navigation bar, inside the content column (DEC-67). Texts go in `common.offline.*` (the tooltip), `shell.offline.*` (the banner) and `shell.update.*` (T-54's prompt), as AD-04 says.
- **AD-39** (agent: the flagged overlap measurement and stretched-data responses, DEC-63 – DEC-65): `e2e/support/section-check.ts` measures sections, and `page-checks.ts` exports `checkSections(page, path)`. It is separate from `checkPage`, so each page is checked from the Ticket that fixes it. It works through the sizes of AC-TEST-07 (plain widths at 1080 px high, DEC-65). At each size it sets the viewport, runs `revealDeferredSections` and measures each marked section's box as DEC-63 says. That box is the union of the border boxes of the section's element and its visible descendants. Each box is clipped to every scroll container between it and the section, and elements that are `display: none`, `visibility: hidden` or zero-sized are skipped. The check fails when two boxes intersect by more than 1 px both ways, and the message names the page, the viewport size and the two sections. `e2e/support/stretch-api.ts` exports `stretchApi(page)` (DEC-64): a `page.route` handler on `/api/**` that fetches the real response with `route.fetch()`. For a `GET` with a JSON body, it repeats each top-level list three times, giving each copy a fresh unique `id`, and repeats the text fields it names in one list (names, titles, subjects, bodies, descriptions) four times. It sets `X-Total-Count` to match, and lets every other request through unchanged.
- **AD-40** (asked): the skeleton e2e check slows the API by a fixed delay and finds loading sections by marker attributes, as AD-28 and AD-36 do. `e2e/support/slow-api.ts` exports `slowApi(page, delayMs = 3000)`: a `page.route` handler on `/api/**` that waits `delayMs`, then passes the request on and returns the Mock API's real response. Every response is delayed, so the Account page's resolver still finishes and the page activates. Each loading section's `<app-data-state>` (DEC-75) carries `data-loading-section="<name>"`. The Dashboard names are `work-queue`, `portfolio-goals`, `market-intelligence` and `my-accounts`. The Account page names are `needs-attention`, `exposure-distribution`, `policy-cards`, `winnability-summary`, `winnability-factors`, `recommendations`, `communication` and `policies-table`. The skeleton's card carries `data-skeleton` and each inner block `data-skeleton-block`. `e2e/support/skeleton-check.ts` exports the two name lists and `checkSkeletons(page, names)`, which waits for each named section's skeleton. It fails, naming the section, when that skeleton never shows, or when one of its blocks' computed `background-color` equals the card's. A Ticket that later adds a loading section marks it and adds its name, and review holds it to that.
- **AD-41** (asked): the shimmer's reduced-motion switch is a signal. `src/app/core/motion/` holds `ReducedMotion` (`providedIn: 'root'`), whose `reduced` signal starts from `matchMedia('(prefers-reduced-motion: reduce)')` and follows its `change` event. Where `matchMedia` is missing (jsdom), it reports `false`. The skeleton renders the shimmer band only while `reduced()` is `false`, so a unit test that provides a fake `ReducedMotion` (a helper in `src/testing/`) sees it come and go. The global reduced-motion rule in `src/styles.css` stays as a second guard. Existing code stays: T-46 (`page-transition.ts` reads the media query itself, once per navigation, which is all it needs).
- **AD-42** (agent: DEC-73, DEC-74 and DEC-77 fix the look, AC-UI-21 the place, and DEC-76 needs the skeleton outside `app-data-state` too): the skeleton is a component `app-skeleton` in `src/app/shared/components/data-state/components/skeleton/`, with inputs `shape` (`'rows' | 'lines'`) and `height` (px). It is a card (`bg-surface`, 1 px `border-border`, `rounded-card`, `overflow-hidden`) holding a heading bar and then as many rows or lines as fit its height, worked out from the height in a `computed()`. Every block is `bg-border` with `rounded-pill`, and the blocks sit in an `aria-hidden="true"` wrapper. The card keeps `role="status"`, `aria-busy="true"`, the `common.dataState.loading` label and `data-check="card"` (AD-28). `app-data-state` renders it while `loading`, passing `skeletonHeight` and a new input `skeletonShape` (default `'lines'`). An Account page `@defer` placeholder uses `app-skeleton` directly. The shimmer is a band, absolutely placed inside the card, with a horizontal gradient from transparent through `color.text` at low opacity and back. It moves with `--animate-shimmer` (1.5 s, linear, infinite), whose keyframes in `src/styles/theme.css` translate it from −100 % to 100 % on `transform` only. `animate-pulse` goes (DEC-74).
- **Cross-cutting ACs:** AC-UI-21 (owner T-55), AC-TEST-10 (owner T-55), AC-TEST-07 (owner T-47), AC-UI-16 (owner T-47), AC-PERF-07 (owner T-50), AC-PWA-11 (owner T-52), AC-PWA-13 (owner T-54), AC-DATA-01 (owner T-07), AC-DATA-11 (owner T-06), AC-DATA-12 (owner T-07), AC-DATA-10 (owner T-18), AC-STATE-01 (owner T-16), AC-STATE-02 (owner T-16), AC-ARCH-01 (owner T-03), AC-ARCH-09 (owner T-34), AC-ARCH-10 (owner T-34), AC-ARCH-11 (owner T-34), AC-ARCH-12 (owner T-34), AC-ARCH-14 (owner T-34), AC-CODE-01 (owner T-41), AC-CODE-02 (owner T-41), AC-CODE-03 (owner T-41), AC-CODE-04 (owner T-41), AC-CODE-05 (owner T-41), AC-CODE-06 (owner T-41), AC-CODE-07 (owner T-41), AC-CODE-08 (owner T-41), AC-CODE-09 (owner T-41), AC-UI-11 (owner T-43), AC-TEST-05 (owner T-44), AC-TEST-06 (owner T-43), AC-ARCH-16 (owner T-34), AC-ARCH-07 (owner T-03), AC-UI-01 (owner T-02), AC-UI-02 (owner T-06), AC-UI-03 (owner T-02), AC-UI-04 (owner T-08), AC-UI-06 (owner T-02), AC-UI-09 (owner T-02), AC-I18N-01 (owner T-03), AC-A11Y-02 (owner T-02), AC-A11Y-03 (owner T-04), AC-A11Y-04 (owner T-08), AC-A11Y-08 (owner T-06), AC-A11Y-09 (owner T-17), AC-A11Y-10 (owner T-02), AC-A11Y-11 (owner T-02), AC-PERF-03 (owner T-03), AC-PERF-04 (owner T-18), AC-CHART-01 (owner T-14), AC-CHART-02 (owner T-23)

### 2.1 Shared building blocks

| Block | Path | Owner |
|---|---|---|
| Design tokens as CSS custom properties | `src/styles/tokens.css` | T-01 |
| Mock API and seed | `mock-api/` | T-01 |
| Account endpoints, `accountOptions` and the delete cascade | `mock-api/server.mjs`, `mock-api/seed.json` | T-35 |
| Routes (every path, lazy) and router config | `src/app/app.routes.ts`, `src/app/app.config.ts` | T-01 |
| Path aliases and the import lint rules | `tsconfig.json`, `eslint.config.js` | T-34 |
| Tailwind theme, motion, scrollbars, focus ring | `src/styles/theme.css`, `src/styles.css` | T-02 |
| Page checks (axe scan, no horizontal scroll at 1920/1280/1024/768) | `e2e/support/page-checks.ts` | T-02 |
| Translation setup, `en.json`, test providers | `public/assets/i18n/en.json`, `src/testing/` | T-03 |
| Lint rules (raw strings, control flow, OnPush, models) | `eslint.config.js`, `eslint-rules/` | T-03 |
| Icon files, icon component, line-to-icon map | `public/assets/icons/`, `src/app/shared/components/icon/`, `src/app/shared/models/line-icons.ts` | T-04 |
| Toasts (service and host) | `src/app/shared/components/toast/` | T-06 |
| Menu (styled CDK menu with trigger) | `src/app/shared/components/menu/` | T-06 |
| Block states (skeleton, error with Retry, empty), moved here by T-34 | `src/app/shared/components/data-state/` | T-06 |
| OpenAPI file and generated client | `openapi.yaml`, `src/app/api/generated/` | T-07 |
| Account endpoints in the OpenAPI file and client | `openapi.yaml`, `src/app/api/generated/` | T-36 |
| Cached reference data (session, news, goals, work queue) | `src/app/core/data/` | T-07 |
| Work queue reload (AD-23) | `src/app/core/data/` | T-38 |
| Custom select (ControlValueAccessor) | `src/app/shared/components/select/` | T-08 |
| Field error message | `src/app/shared/components/field-error/` | T-08 |
| Formatting pipes (dates, money, compact money, percent) | `src/app/shared/pipes/` | T-09 |
| Loss-ratio pill, winnability chip, status dot | `src/app/shared/components/loss-ratio-pill/`, `src/app/shared/components/winnability-chip/`, `src/app/shared/components/status-dot/` | T-09 |
| HTTP interceptors and their context tokens | `src/app/core/http/` | T-10 |
| Role store | `src/app/core/auth/` | T-10 |
| Underwriter guard factory (AD-22) | `src/app/core/auth/` | T-39 |
| Shell layout (header, nav, main landmarks) | `src/app/core/shell/` | T-11 |
| Dashboard page frame and slots | `src/app/features/dashboard/page/` | T-12 |
| List toolbar (search, Filter, Sort, Group, + New) | `src/app/shared/components/list-toolbar/` | T-18 |
| Account page frame, slots and account store | `src/app/features/account/page/`, `src/app/features/account/state/account.store.ts` | T-21 |
| Chart text alternative (visually hidden value table) | `src/app/shared/components/chart-table/` | T-23 |
| Line chart and horizontal bar chart | `src/app/shared/components/line-chart/`, `src/app/shared/components/bar-chart/` | T-23 |
| Routed dialog and dialog panel styling (AD-21) | `src/app/shared/components/routed-dialog/` | T-39 |
| Readable-code lint rules and their local rules (AD-27) | `eslint.config.js`, `eslint-rules/` | T-41 |
| Badge check in the page checks, and badge markers (AD-28) | `e2e/support/page-checks.ts` | T-43 |
| Card-overflow check in the page checks, and card markers (AD-28) | `e2e/support/page-checks.ts` | T-44 |
| Content column (AD-30) | `src/styles/theme.css`, `src/app/core/shell/` | T-45 |
| Page transition (AD-29) | `src/app/core/navigation/`, `src/styles/page-transition.css` | T-46 |
| Section-overlap check and section markers (AD-36, AD-39) | `e2e/support/section-check.ts`, `e2e/support/page-checks.ts` | T-47 |
| Stretched API responses (AD-39) | `e2e/support/stretch-api.ts` | T-47 |
| Service worker config and the PWA e2e run (AD-33, AD-37) | `ngsw-config.json`, `playwright.pwa.config.ts`, `scripts/serve-pwa.mjs`, `e2e/pwa/support/` | T-50 |
| New-version deploy helper (AD-34) | `e2e/pwa/support/` | T-50 |
| App icon source, generator and icon files (AD-35) | `scripts/app-icon/`, `public/icons/`, `public/favicon.ico` | T-51 |
| Network status (AD-38) | `src/app/core/network/` | T-52 |
| Offline-disabled directive and its tooltip (AD-38) | `src/app/shared/directives/offline-disabled/` | T-52 |
| New-version prompt | `src/app/core/updates/` | T-54 |
| Shared skeleton with shapes and shimmer (AD-42) | `src/app/shared/components/data-state/`, `src/styles/theme.css` | T-55 |
| Reduced-motion signal and its test helper (AD-41) | `src/app/core/motion/`, `src/testing/` | T-55 |
| Slowed API and skeleton check (AD-40) | `e2e/support/slow-api.ts`, `e2e/support/skeleton-check.ts` | T-55 |

## 3. Build order

- **Wave 1:** T-01
- **Wave 2:** T-02, T-03, T-04, T-05, T-35
- **Wave 3:** T-06, T-07, T-08, T-09
- **Wave 4:** T-10, T-11, T-12, T-29
- **Wave 5:** T-13, T-14, T-15, T-17, T-21
- **Wave 6:** T-16, T-18, T-22, T-23
- **Wave 7:** T-19, T-24, T-25, T-26, T-28
- **Wave 8:** T-20, T-27, T-30
- **Wave 9:** T-34
- **Wave 10:** T-31, T-36
- **Wave 11:** T-37, T-38
- **Wave 12:** T-39
- **Wave 13:** T-32, T-40
- **Wave 14:** T-41
- **Wave 15:** T-42, T-45
- **Wave 16:** T-43, T-46
- **Wave 17:** T-44, T-50
- **Wave 18:** T-47, T-51, T-52, T-55
- **Wave 19:** T-48, T-49, T-54
- **Wave 20:** T-53
- **Wave 21:** T-33, T-56, T-57
- **Wave 22:** T-58

## 4. Tickets

### T-01 · scaffold the app

- **Commit:** `chore(scaffold)`
- **Blocked by:** none
- **Implements:** AC-SHELL-08, AC-ARCH-02, AC-ARCH-06
- **Design Regions:** none
- **Areas:** the repo root, `src/`, `public/`, `e2e/`, `mock-api/`, `.github/`
- **Standard scaffold:** copy the scaffold kit, following SCAFFOLD.md (`.claude/stack/angular/scaffold/SCAFFOLD.md`), step by step. The same for every project; nothing here is repeated as an AC.
  - Step 1: `ng new` into the gitignored temporary folder `.scaffold-tmp/` with `--ai-config=none`: Angular 22 as the CLI makes it (standalone, zoneless, strict, routing, Vitest), CSS, npm, no SSR.
  - Step 2: move its files to the root, merging its `.gitignore` into the template's (plus the Playwright outputs) and dropping its `README.md` and `.vscode/`.
  - Step 3: copy the kit verbatim: the CI workflow with the jobs `lint`, `test`, `build`, `e2e`, `ac-trace` and `pr-title`; the Husky pre-commit (lint-staged: Prettier and ESLint) and pre-push (`tsc --noEmit`) hooks; Prettier; ESLint with angular-eslint `strictTypeChecked` and `stylisticTypeChecked`, template accessibility rules, `--max-warnings 0` and `eslint-comments/require-description`; `env-ports.mjs`, `proxy.conf.mjs`, `playwright.config.ts` (1920 wide, app and Mock API as web servers), the token-assertion helper `e2e/support/tokens.ts`, `mock-api/server.mjs` and `.nvmrc`. Then add `noUncheckedIndexedAccess`, the proxy config, the npm scripts `start`, `start:api`, `lint`, `test` and `e2e`, and the dev dependencies, with `json-server` pinned to `0.17.4` and `@playwright/test` to the CI image's version.
  - Step 4: `npm install`, `npx husky init` keeping the kit's hooks, `npx playwright install chromium`.
  - Step 5: the folder skeleton (`src/app/core/`, `src/app/shared/`, `src/app/features/<feature>/`, unless an architecture AC or AD names another layout), an empty lazy route per feature showing a "Not built" page, `src/styles/tokens.css` from the Spec's Design tokens table, and an e2e test per token row.
  - Step 6: build the project part, **This project adds** below.
  - Step 7: `npm run lint`, `npm test`, `npm run build` and `npm run e2e` pass locally, then the PR's CI is green.
- **This project adds:**
  - The Mock API for the whole Data contract (Spec § 6 Data contract, with DEC-08, DEC-16, DEC-17 and DEC-33): `mock-api/seed.json` with fixed values, and the custom endpoints in `mock-api/server.mjs`'s marked block: `GET /api/policies/check-unique` and the duplicate-`policyNo` rule (409) on `POST` and `PUT /api/policies/:id`, with `POST` setting `version: 1`. `If-Match` is accepted and ignored (DEC-33).
  - Seed coverage: the design's Maritime Logistics Corp account with its sample data in every resource (policies, attention items, winnability, monthly scores over at least six months, recommendations, messages with attachments and replies); at least 25 accounts (three pages of 10); at least 30 work queue items, with at least 12 assigned to the session user (`id` 1); every value the Spec names at least once (account status, appetite, winnability level, stage, policy status, message status, news impact, work queue status and type, every line of business); one account with no policies, attention items, recommendations or messages (the empty states); a policy with null dates, one with `expiringPremium` 0, and one with a null `lossRatio`.
  - The account logo: the PNG embedded in `ACCOUNT GENERAL.svg` saved as `public/assets/images/maritime-logistics-logo.png`; Maritime Logistics Corp's `logoUrl` points to it and every other account's `logoUrl` is null.
  - The features `dashboard`, `account` and `coming-soon` (AC-ARCH-02). Lazy routes (AC-ARCH-06): `/dashboard`, `/accounts/:id`, and `/brokers`, `/submissions`, `/organizations`, `/goals-rules` and `/admin`, each loading the `coming-soon` feature with `data.section` set. `''` and `**` redirect to `/dashboard` (AC-SHELL-08). The router config adds `withInMemoryScrolling` as AD-16 says.
  - The dependencies of AD-03.
- **Done when:**
  - Against `npm run start:api`: `GET /api/accounts?_page=1&_limit=10` returns 10 rows with `X-Total-Count` of at least 25; `GET /api/policies/check-unique?policyNo=<a seeded number>` returns `{ "unique": false }`, and without `policyNo` returns 400; a `POST /api/policies` with a seeded `policyNo` returns 409; `GET /api/messages/<id>/replies`, `GET /api/winnability/<account id>`, `GET /api/session` and `GET /api/portfolioGoals` return the Data contract's shapes.
  - A unit test checks every route in `app.routes.ts` is lazy and the two redirects.

### T-02 · set up the tailwind theme and motion

- **Commit:** `feat(ui)`
- **Blocked by:** T-01
- **Implements:** AC-UI-01, AC-UI-03, AC-UI-06, AC-UI-09, AC-UI-10, AC-A11Y-10, AC-A11Y-11
- **Design Regions:** none
- **Areas:** `src/styles.css`, `src/styles/theme.css`, `.postcssrc.json`, `e2e/support/page-checks.ts`, `e2e/styles.spec.ts`
- **Seams:** `checkPage(page, path)` in the page-check helper; computed styles in e2e.
- **Done when:**
  - Tailwind is set up as AD-09 says; no token value is repeated outside `tokens.css`.
  - Global styles: Manrope on `body`; the page background with the design's glow and shade (`color.glow`, `color.shade`); theme scrollbars (`scrollbar-color` and `::-webkit-scrollbar` from tokens) for every scrollable element; a visible `:focus-visible` ring for every interactive element (the mechanism behind AC-A11Y-02); one `prefers-reduced-motion: reduce` rule that sets every transition and animation to none.
  - `e2e/support/page-checks.ts` exports `checkPage(page, path)`: an axe scan with `color-contrast` off (DEC-34) and `label-content-name-mismatch` on, failing on serious or critical violations, and a check that the page doesn't scroll horizontally at 1920, 1280, 1024 and 768 px. Every page Ticket calls it from its own e2e spec. T-02 proves it on the "Not built" page.
- **Notes:** seven ACs, but all are global configuration checked by a few e2e assertions; AC-UI-06 is a review item that every later Ticket follows by using the motion values.

### T-03 · set up translations and lint rules

- **Commit:** `feat(i18n)`
- **Blocked by:** T-01
- **Implements:** AC-I18N-01, AC-I18N-02, AC-ARCH-01, AC-ARCH-04, AC-ARCH-07, AC-PERF-03
- **Design Regions:** none
- **Areas:** `eslint.config.js`, `eslint-rules/`, `public/assets/i18n/`, `src/app/app.config.ts`, `src/app/shared/not-built/`, `src/testing/`
- **Seams:** ESLint's `RuleTester` for the local rules; a component test rendering translated text.
- **Done when:**
  - `provideTranslateService` with the HTTP loader and English as default; `en.json` starts with the namespaces of AD-04, and the "Not built" page's text moves into it.
  - The raw-string rule of AD-10, with `RuleTester` cases for text nodes and for each attribute.
  - ESLint rules: `@angular-eslint/template/prefer-control-flow`, `@angular-eslint/prefer-standalone`, `@angular-eslint/prefer-on-push-component-change-detection`, and `no-restricted-syntax` against `interface` and `type` declarations in `*.component.ts` and `*.service.ts`. Every `@for` tracks by `id`, checked by a local rule. Method calls in templates are left to review, since lint can't tell a signal read from a method call.
  - `src/testing/` exports the providers unit tests use to load the real `en.json` (AD-14).

### T-04 · extract the design icons

- **Commit:** `feat(shared)`
- **Blocked by:** T-01
- **Implements:** AC-ARCH-03, AC-ARCH-05, AC-A11Y-03
- **Design Regions:** none
- **Areas:** `public/assets/icons/`, `src/app/shared/components/icon/`, `src/app/shared/models/line-icons.ts`
- **Seams:** the icon component with `HttpTestingController`.
- **Done when:**
  - Every distinct icon in both designs is a file, as AD-02 says: the seven nav tabs, search, the avatar menu chevron, the tab-row arrows, the toolbar buttons (Filter, Sort, Group, + New), the row actions button, the line-of-business icons, the attachment clip, the step check and dashed circle, the compliance check, and the Needs Attention and metric card icons.
  - `<app-icon>` as AD-11 says, in `components/icon/icon.component.ts` (the folder rule of AC-ARCH-03 that every later component follows).
  - `line-icons.ts` maps each of the ten lines of business in the Spec's Domain terms to an icon file.

### T-05 · host the app on render

- **Commit:** `build(hosting)`
- **Blocked by:** T-01
- **Implements:** none
- **Design Regions:** none
- **Areas:** `render.yaml`, `hosting/`
- **Done when:**
  - `render.yaml` and `hosting/server.mjs` as AD-01 says; the build and start commands are `npm ci && npm run build` and `node hosting/server.mjs`, with Node from `.nvmrc` and `PORT` from Render.
  - Locally, after `npm run build`, `node hosting/server.mjs` serves the app at `/`, a deep link such as `/accounts/1` returns the app, and `/api/accounts` returns the seed.
  - The PR body gives the human's one-time Render steps and the URL the service will have.
- **Notes:** the README (T-33) links the URL. The hosted app shows "Not built" pages until the features merge, then follows `main`.

### T-06 · build toasts, menus and block states

- **Commit:** `feat(shared)`
- **Blocked by:** T-02, T-03, T-04
- **Implements:** AC-UI-02, AC-UI-08, AC-A11Y-06, AC-A11Y-08, AC-DATA-11
- **Design Regions:** none
- **Areas:** `src/app/core/toast/`, `src/app/shared/components/toast-host/`, `src/app/shared/components/menu/`, `src/app/shared/components/data-state/`, `src/app/app.html`, `src/app/app.ts`, `e2e/toast.spec.ts`
- **Seams:** the toast service (show → visible toasts signal, fake timers for the 5 s dismiss); the menu and block-state components through Testing Library.
- **Done when:**
  - The toast service takes a translation key and a kind (info, success, error); the host sits in `app.html`, with info and success in an `aria-live="polite"` region and errors with `role="alert"`; enter, leave and reflow animate with `animate.enter` and `animate.leave` and the motion values of AD-09.
  - The menu is a CDK menu (AD-15) taking its items as input and emitting the chosen one, styled from tokens, with focus returning to its trigger.
  - `<app-data-state>` takes the block's loading, error and empty state, shows a skeleton of a given height with `aria-busy="true"`, an error message with a Retry button that emits a retry, or the empty content the block projects. Every data block uses it.

### T-07 · generate the api client

- **Commit:** `feat(api)`
- **Blocked by:** T-03
- **Implements:** AC-DATA-01, AC-DATA-02, AC-DATA-03, AC-DATA-09, AC-DATA-12
- **Design Regions:** none
- **Areas:** `openapi.yaml`, `ng-openapi.config.ts`, `src/app/api/generated/`, `src/app/core/data/`, `scripts/`, `package.json`, `.github/workflows/ci.yml`, `eslint.config.js`, `src/app/app.config.ts`
- **Seams:** the reference-data services with `HttpTestingController` (one request for many subscribers).
- **Done when:**
  - `openapi.yaml` describes every endpoint, query parameter, header (`If-Match`, `X-Correlation-ID`) and schema in Spec § 6 Data contract, including `check-unique` and its 400, the 409 write rule and the replies sub-resource.
  - Generation and its CI check as AD-08 says; the generated client is committed.
  - `src/app/core/data/` exposes session, the three newest news items, portfolio goals and the work queue, each fetched once and shared with `shareReplay({ bufferSize: 1, refCount: false })`; a failed fetch isn't cached, so a Retry refetches.
- **Notes:** AC-DATA-01 and AC-DATA-12 are review rules every later Ticket follows; this Ticket sets the pattern in `core/data/`.

### T-08 · build the select and field errors

- **Commit:** `feat(shared)`
- **Blocked by:** T-02, T-03, T-04
- **Implements:** AC-POL-09, AC-UI-04, AC-UI-07, AC-A11Y-04, AC-A11Y-05
- **Design Regions:** none
- **Areas:** `src/app/shared/components/select/`, `src/app/shared/components/field-error/`, `e2e/select.spec.ts`
- **Seams:** the select inside a Reactive Form and inside a template-driven form in test hosts.
- **Done when:**
  - `<app-select>` is a ControlValueAccessor on a CDK overlay (AD-15), with options as input, styled from tokens (surface, border, focus ring, option list), and the roles, states and keys of AC-A11Y-05; its label comes from `aria-labelledby` or a `label` input.
  - `<app-field-error>` takes a control and a map from error key to translation key, shows the first error once the control is touched or the form submitted, exposes the `id` the control's `aria-describedby` points at, and animates as AC-UI-07 says.

### T-09 · add formatting pipes and badges

- **Commit:** `feat(shared)`
- **Blocked by:** T-02, T-03
- **Implements:** none
- **Design Regions:** none
- **Areas:** `src/app/shared/pipes/`, `src/app/shared/components/loss-ratio-pill/`, `src/app/shared/components/winnability-chip/`, `src/app/shared/components/status-dot/`
- **Seams:** each pipe's `transform`; each badge through Testing Library.
- **Done when:**
  - Pure pipes for DEC-13's formats: `MM/DD/YYYY` and `M/D/YYYY` dates, compact money (`$2.3M`, `$875K`), whole-dollar money with cents only when not whole (`$64,829.83`), and percentages with at most one decimal; each has unit tests on the Spec's sample values.
  - The loss-ratio pill coloured by DEC-12 (with "N/A" for null), the winnability chip with four `aria-hidden` dots and the level name (DEC-15), and the status dot taking a colour role.
- **Notes:** no AC of its own: the Tickets that show these values cite the ACs (AC-DASH-03, AC-DASH-11, AC-ACCT-08, AC-ACCT-20 and others).

### T-10 · add the http interceptors

- **Commit:** `feat(core)`
- **Blocked by:** T-06, T-07
- **Implements:** AC-DATA-04, AC-DATA-05, AC-DATA-06, AC-DATA-07, AC-DATA-08
- **Design Regions:** none
- **Areas:** `src/app/core/http/`, `src/app/core/auth/`, `src/app/app.config.ts`
- **Seams:** each interceptor through `HttpClient` with `HttpTestingController`; the role store with a fake `localStorage`.
- **Done when:**
  - Five functional interceptors registered with `withInterceptors` in the order and with the context tokens of AD-12.
  - The role store in `src/app/core/auth/`: a `role` signal (`underwriter` or `viewer`), persisted in `localStorage`, default `underwriter` (DEC-09).
  - The error toasts use translation keys under `errors.*` with the English text of AC-DATA-05.

### T-11 · build the shell and navigation bar

- **Commit:** `feat(shell)`
- **Blocked by:** T-04, T-06
- **Implements:** AC-SHELL-04, AC-SHELL-06, AC-SHELL-07, AC-A11Y-01, AC-A11Y-02
- **Design Regions:** `D-DASH.nav`, `D-ACCT.nav`
- **Areas:** `src/app/core/shell/`, `src/app/features/coming-soon/`, `src/app/app.html`, `src/app/app.ts`, `e2e/shell.spec.ts`
- **Seams:** the nav component with the router; the overflow arrows in e2e at a narrow width.
- **Done when:**
  - The shell lays out the `header` (an empty header region T-13 fills), the `nav` and the `main` landmark around the router outlet and the toast host.
  - The nav's tab list is navigation and menu configuration (AC-DATA-01's exception). Accounts links to `/dashboard#my-accounts` (AD-16) and is active only on `/accounts/:id` (DEC-06).
  - The Coming soon page shows the section's name as its `h1`; its e2e calls `checkPage`.
  - AC-A11Y-01's e2e covers `/dashboard`, `/accounts/:id` and a Coming soon page, checking the landmarks and that there's exactly one `h1`; the page Tickets keep it green.

### T-12 · lay out the dashboard page

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-06, T-07
- **Implements:** AC-DASH-08, AC-DASH-09, AC-A11Y-10, AC-UI-03
- **Design Regions:** `D-DASH.quick-actions`, `D-DASH.market-intelligence`
- **Areas:** `src/app/features/dashboard/dashboard.routes.ts`, `src/app/features/dashboard/components/dashboard-page/`, `src/app/features/dashboard/components/quick-actions/`, `src/app/features/dashboard/components/market-intelligence/`, `e2e/dashboard.spec.ts`
- **Done when:**
  - The page grid at 1920 px follows the Dashboard's region crops, with slots (AD-05) for `work-queue`, `portfolio-goals` and `my-accounts`; the My accounts slot has `id="my-accounts"` (AD-16).
  - Market intelligence reads the cached news from `core/data/` and uses `<app-data-state>`.
  - `e2e/dashboard.spec.ts` calls `checkPage(page, '/dashboard')`.

### T-13 · build the app header

- **Commit:** `feat(shell)`
- **Blocked by:** T-10, T-11
- **Implements:** AC-SHELL-01, AC-SHELL-02, AC-SHELL-03
- **Design Regions:** `D-DASH.header`
- **Areas:** `src/app/core/shell/components/app-header/`, `src/app/core/shell/components/avatar-menu/`, `e2e/header.spec.ts`
- **Seams:** the header with the session and work queue from `core/data/` faked; the open-task count as a `computed()`.
- **Done when:**
  - The greeting's open-task count is a `computed()` over the cached session and work queue (DEC-14), and is the `h1` on `/dashboard` only (AD-17).
  - The avatar menu uses the shared menu (T-06) and the role store (T-10).

### T-14 · show the portfolio goals

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-12
- **Implements:** AC-DASH-06, AC-DASH-07, AC-CHART-01, AC-CHART-02
- **Design Regions:** `D-DASH.portfolio-goals`
- **Areas:** `src/app/features/dashboard/components/portfolio-goals/`, `src/app/features/dashboard/components/goal-meter/`
- **Seams:** the goal meter component (inputs → bar widths, marker or band, labels).
- **Done when:**
  - The four indicators are one reusable `goal-meter` drawn in HTML/SVG (AC-CHART-01), each a `role="meter"` whose accessible name states its values (AC-CHART-02); percentages and deltas are `computed()`.
  - Fills `portfolio-goals` slot only (AD-05).

### T-15 · show the work queue table

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-09, T-12
- **Implements:** AC-DASH-03, AC-DASH-04, AC-DASH-05, AC-PERF-02
- **Design Regions:** `D-DASH.work-queue`
- **Areas:** `src/app/features/dashboard/components/work-queue-table/`, `src/app/features/dashboard/models/work-queue.model.ts`, `e2e/work-queue.spec.ts`
- **Seams:** the table component with rows as input.
- **Done when:**
  - The table takes its rows as an input and renders them through `cdk-virtual-scroll-viewport` with a fixed `itemSize` under a sticky header row, inside the card's fixed height.
  - The row actions use the shared menu (DEC-20); dates use the `MM/DD/YYYY` pipe and status dots the shared status dot.
  - For now it fills the `work-queue` slot showing every work queue item; T-16 adds the tabs around it.

### T-16 · add the work queue tabs

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-15
- **Implements:** AC-DASH-01, AC-DASH-02, AC-A11Y-07, AC-STATE-01, AC-STATE-02
- **Design Regions:** `D-DASH.work-queue`
- **Areas:** `src/app/features/dashboard/components/work-queue/`, `src/app/features/dashboard/state/work-queue.store.ts`
- **Seams:** the store (tab signal and cached items → counts and rows), and the card through Testing Library with the router.
- **Done when:**
  - The store follows AD-06: provided on the work-queue card, it reads the cached work queue once and derives the three counts and the visible rows with `computed()` (DEC-14), and keeps the tab in query param `wq`.
  - The tabs are a `tablist` with roving `tabindex` and arrow keys, the table their `tabpanel`.

### T-17 · show the my accounts table

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-09, T-11, T-12
- **Implements:** AC-DASH-10, AC-DASH-11, AC-DASH-18, AC-SHELL-05, AC-A11Y-09
- **Design Regions:** `D-DASH.my-accounts`
- **Areas:** `src/app/features/dashboard/components/my-accounts/`, `src/app/features/dashboard/components/my-accounts-table/`, `src/app/features/dashboard/state/my-accounts.store.ts`, `src/app/features/dashboard/models/my-accounts.model.ts`, `e2e/my-accounts.spec.ts`
- **Seams:** the store with `HttpTestingController`; the table with rows as input.
- **Done when:**
  - The store (AD-06) loads `GET /accounts?_page=1&_limit=10` through the generated client; the table renders the cells with the shared pipes and badges (T-09), `th scope="col"` and an accessible name.
  - AC-SHELL-05's e2e clicks the Accounts tab from a Coming soon page and checks My accounts is in view; T-21 adds the breadcrumb's case.

### T-18 · add the my accounts toolbar

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-08, T-17
- **Implements:** AC-DASH-12, AC-DASH-13, AC-DASH-14, AC-DATA-10, AC-PERF-04
- **Design Regions:** `D-DASH.my-accounts`
- **Areas:** `src/app/shared/components/list-toolbar/`, `src/app/features/dashboard/components/my-accounts/`, `src/app/features/dashboard/state/my-accounts.store.ts`
- **Seams:** the store's query pipeline with fake timers (debounce, cancel); the toolbar through Testing Library.
- **Done when:**
  - `<app-list-toolbar>` is reusable: a search field emitting the trimmed term after 300 ms, a Filter button opening a CDK panel that projects the caller's selects, Sort and Group menus built from the caller's options, and an optional "+ New" button. The Communication and Policies toolbars reuse it unchanged.
  - Search, filter and sort feed one `switchMap` pipeline in the store; the Mock API does the filtering and sorting (`q`, `status`, `appetite`, `_sort`, `_order`).

### T-19 · group and page my accounts

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-18
- **Implements:** AC-DASH-15, AC-DASH-16, AC-DASH-17, AC-DASH-19, AC-DASH-20
- **Design Regions:** `D-DASH.my-accounts`
- **Areas:** `src/app/features/dashboard/components/my-accounts/`, `src/app/features/dashboard/components/my-accounts-table/`, `src/app/features/dashboard/components/paginator/`, `src/app/features/dashboard/state/my-accounts.store.ts`
- **Seams:** the store (query params ↔ state, `X-Total-Count` → page count, rows → groups as a `computed()`).
- **Done when:**
  - The page count comes from the `X-Total-Count` header of the generated client's response.
  - The store syncs all seven query params of AC-DASH-17 with the router, restoring them on load.

### T-20 · match the dashboard to the design

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-13, T-14, T-16, T-19
- **Implements:** AC-DASH-21, AC-UI-05, AC-UI-03, AC-A11Y-02
- **Design Regions:** `D-DASH.header`, `D-DASH.nav`, `D-DASH.work-queue`, `D-DASH.portfolio-goals`, `D-DASH.quick-actions`, `D-DASH.market-intelligence`, `D-DASH.my-accounts`
- **Areas:** `src/app/features/dashboard/`, `src/app/core/shell/`, `e2e/dashboard-design.spec.ts`
- **Done when:**
  - AC-DASH-21's e2e follows AD-13, and every region judges `match` or `minor` with `visual-check`.
  - The tablet layout from 768 to 1279 px (DEC-28) and the Tab order across the whole page are checked in e2e.
- **Notes:** fixes only what the design comparison finds; behaviour changes are out of scope.

### T-21 · build the account page and header

- **Commit:** `feat(account)`
- **Blocked by:** T-10
- **Implements:** AC-ACCT-01, AC-ACCT-02, AC-ACCT-03, AC-PERF-01, AC-PERF-05, AC-A11Y-10, AC-UI-03
- **Design Regions:** `D-ACCT.account-header`
- **Areas:** `src/app/features/account/account.routes.ts`, `src/app/features/account/data/account.resolver.ts`, `src/app/features/account/state/account.store.ts`, `src/app/features/account/components/account-page/`, `src/app/features/account/components/account-header/`, `e2e/account.spec.ts`
- **Seams:** the resolver with `HttpTestingController` and the router; the header with an account as input.
- **Done when:**
  - The resolver loads the account through the generated client with `SKIP_ERROR_TOAST` (AD-12) and handles the 404 itself.
  - The page provides the account store (AD-06), holding the resolved account and the account's policies (`GET /policies?accountId=`, unfiltered) for the sections.
  - The page lays out its sections' slots (AD-05), with the `@defer (on viewport; prefetch on idle)` blocks of AC-PERF-01 for Account Details, Communication and the Policies table, each placeholder the height of its region crop.
  - The breadcrumb's "Accounts" links to `/dashboard#my-accounts` (AD-16); `e2e/account.spec.ts` calls `checkPage` on Maritime Logistics Corp's page.
- **Notes:** seven ACs, of which AC-PERF-05, AC-A11Y-10 and AC-UI-03 are a directive and one helper call.

### T-22 · show attention, status and compliance

- **Commit:** `feat(account)`
- **Blocked by:** T-21
- **Implements:** AC-ACCT-04, AC-ACCT-09, AC-ACCT-10
- **Design Regions:** `D-ACCT.needs-attention`, `D-ACCT.account-status`, `D-ACCT.compliance`
- **Areas:** `src/app/features/account/components/needs-attention/`, `src/app/features/account/components/account-status/`, `src/app/features/account/components/compliance/`
- **Done when:**
  - Each section fills its own slot (AD-05); status and compliance read the account store, Needs Attention fetches `GET /attentionItems?accountId=` with `<app-data-state>`.
- **Notes:** three small regions in one Ticket: each is one list from one source.

### T-23 · show the winnability summary

- **Commit:** `feat(account)`
- **Blocked by:** T-09, T-21
- **Implements:** AC-ACCT-11, AC-ACCT-12, AC-A11Y-07, AC-CHART-01, AC-CHART-02
- **Design Regions:** `D-ACCT.details-nav`, `D-ACCT.winnability-summary`
- **Areas:** `src/app/features/account/components/account-details/`, `src/app/features/account/components/winnability-summary/`, `src/app/features/account/state/winnability.store.ts`, `src/app/shared/components/chart-table/`, `src/app/shared/components/line-chart/`, `src/app/shared/components/bar-chart/`
- **Seams:** the store (scores → monthly means as a `computed()`); the charts with data as input.
- **Done when:**
  - The side navigation is a `tablist` (AC-A11Y-07) whose section counts are configuration (DEC-21); the Winnability panel has the id and `tabindex` of AD-16.
  - The line chart and the horizontal bar chart are shared SVG components with data as input; each renders `<app-chart-table>`, a visually hidden table of its values.
  - The store loads `GET /winnability/:accountId` and `GET /winnabilityScores?accountId=`; T-24 reads the same store.

### T-24 · show winnability factors and advice

- **Commit:** `feat(account)`
- **Blocked by:** T-23
- **Implements:** AC-ACCT-13, AC-ACCT-14
- **Design Regions:** `D-ACCT.winnability-factors`, `D-ACCT.recommendations`
- **Areas:** `src/app/features/account/components/winnability-factors/`, `src/app/features/account/components/recommendations/`, `src/app/features/account/state/recommendations.store.ts`
- **Seams:** the recommendations store with `HttpTestingController` (optimistic apply, rollback on error).
- **Done when:**
  - Factor bars use the shared bar chart from T-23.
  - Apply sends `PATCH /recommendations/:id` with `RESOURCE_VERSION` and `SKIP_ERROR_TOAST` (AD-12); the store updates the item at once and restores it with an error toast on failure.

### T-25 · show metrics and policy cards

- **Commit:** `feat(account)`
- **Blocked by:** T-09, T-21, T-23
- **Implements:** AC-ACCT-05, AC-ACCT-06, AC-ACCT-07, AC-ACCT-08, AC-CHART-02
- **Design Regions:** `D-ACCT.performance-metrics`, `D-ACCT.policy-cards`
- **Areas:** `src/app/features/account/components/performance-metrics/`, `src/app/features/account/components/exposure-chart/`, `src/app/features/account/components/policy-cards/`
- **Seams:** the exposure shares as a `computed()` over the store's policies; the cards with policies as input.
- **Done when:**
  - Exposure shares and the top three are computed in the client from the account store's policies (DEC-22); the chart renders `<app-chart-table>`.
  - "See all factors" scrolls to and focuses `#winnability` (AD-16).

### T-26 · list the account messages

- **Commit:** `feat(account)`
- **Blocked by:** T-18, T-21
- **Implements:** AC-ACCT-15, AC-ACCT-16, AC-ACCT-17
- **Design Regions:** `D-ACCT.communication`
- **Areas:** `src/app/features/account/components/communication/`, `src/app/features/account/components/message-card/`, `src/app/features/account/state/messages.store.ts`
- **Seams:** the messages store's query pipeline with fake timers; the message card with a message as input.
- **Done when:**
  - The toolbar is the shared list toolbar (T-18) unchanged; search and filter refetch through one `switchMap` with `q` and `status`; grouping is a `computed()`.
  - A message with status `read` shows no tag, as the design's third card does.
- **Notes:** AC-ACCT-15 gives every card a Reply button, Responded ones included, although the design's Responded card has none: the AC governs.

### T-27 · reply to a message

- **Commit:** `feat(account)`
- **Blocked by:** T-08, T-26
- **Implements:** AC-ACCT-18
- **Design Regions:** none
- **Areas:** `src/app/features/account/components/reply-form/`, `src/app/features/account/state/messages.store.ts`, `src/app/features/account/components/message-card/`
- **Seams:** the messages store's reply method with `HttpTestingController` (both requests, rollback).
- **Done when:**
  - The reply form is a Reactive Form using `<app-field-error>`; its result is announced (AC-A11Y-08).
  - Send posts the reply and patches the message (with `RESOURCE_VERSION`, AD-12) and rolls both back with one error toast if either fails.

### T-28 · show the policies table

- **Commit:** `feat(account)`
- **Blocked by:** T-09, T-18, T-21
- **Implements:** AC-ACCT-19, AC-ACCT-20, AC-ACCT-21, AC-ACCT-22
- **Design Regions:** `D-ACCT.policies-table`
- **Areas:** `src/app/features/account/components/policies-table/`, `src/app/features/account/state/policies-table.store.ts`, `src/app/features/account/models/policy-row.model.ts`
- **Seams:** the store (rows → rate changes and TOTAL as `computed()`), with `HttpTestingController` for its query pipeline.
- **Done when:**
  - The store loads `GET /policies?accountId=` with the toolbar's `q` and `status` through one `switchMap`; rate change and the TOTAL row follow DEC-13 as `computed()` signals, so later optimistic changes (T-31) flow into them.
  - The toolbar is the shared list toolbar (T-18) unchanged, without "+ New" until T-30.

### T-29 · build the policy form fields

- **Commit:** `feat(policy)`
- **Blocked by:** T-07, T-08
- **Implements:** AC-POL-04, AC-POL-05, AC-POL-06
- **Design Regions:** none
- **Areas:** `src/app/features/account/components/policy-form/`, `src/app/features/account/data/policy-number.validator.ts`, `src/app/features/account/models/policy-form.model.ts`
- **Seams:** the validators as functions; the form component through Testing Library with `HttpTestingController` and fake timers.
- **Done when:**
  - The form component takes an optional policy as input and emits the form value on Save and a cancel event. The dialog and saving come in T-30 and T-31.
  - Line and status use `<app-select>`; every field uses `<app-field-error>` (AC-UI-07) and has a label (AC-A11Y-04).
  - The async validator calls the generated `check-unique` method after 300 ms, cancelling the previous call.

### T-30 · open the policy dialog by role

- **Commit:** `feat(policy)`
- **Blocked by:** T-28, T-29
- **Implements:** AC-POL-01, AC-POL-02, AC-POL-03, AC-A11Y-10
- **Design Regions:** none
- **Areas:** `src/app/features/account/account.routes.ts`, `src/app/features/account/components/policy-dialog/`, `src/app/features/account/data/policy-role.guard.ts`, `src/app/features/account/components/policies-table/`, `e2e/policy-dialog.spec.ts`
- **Seams:** the guard as a function with the role store faked; the dialog route in e2e.
- **Done when:**
  - The child routes of DEC-10 open the form in a CDK dialog (AD-15) over the Account page; closing navigates back to `/accounts/:id`.
  - The Policies toolbar's "+ New" and the row menu's "Edit" show only for the underwriter role.
  - `e2e/policy-dialog.spec.ts` calls `checkPage` with the dialog open.

### T-31 · save policies optimistically

- **Commit:** `feat(policy)`
- **Blocked by:** T-30, T-34
- **Implements:** AC-POL-07, AC-POL-08, AC-TEST-01
- **Design Regions:** none
- **Areas:** `src/app/features/account/policies-table/`, `src/app/features/account/account.routes.ts`, `e2e/happy-path.spec.ts`
- **Seams:** the policies-table store's save method with `HttpTestingController` (201, 409, 412, 5xx).
- **Done when:**
  - Save goes through the policies-table store: it applies the change to the rows at once (the TOTAL follows through its `computed()`), sends `POST` or `PUT` with `RESOURCE_VERSION` and `SKIP_ERROR_TOAST` (AD-12), and rolls back on failure with the 409 and 412 handling of AC-POL-08.
  - The policies-table store is provided in the account route's `providers` (AD-20), so the policy dialog saves through the same instance the table reads.
  - The happy path of AC-TEST-01 runs against the real Mock API and adds its policy to an account whose policies no other e2e test counts (the Mock API has no policy `DELETE`).
- **Notes:** builds in the section layout T-34 leaves (AD-18), under `policies-table/`.

### T-32 · match the account page to the design

- **Commit:** `feat(account)`
- **Blocked by:** T-22, T-24, T-25, T-27, T-31, T-36, T-39
- **Implements:** AC-ACCT-23, AC-UI-05, AC-UI-03, AC-A11Y-02
- **Design Regions:** `D-ACCT.nav`, `D-ACCT.account-header`, `D-ACCT.needs-attention`, `D-ACCT.performance-metrics`, `D-ACCT.policy-cards`, `D-ACCT.account-status`, `D-ACCT.compliance`, `D-ACCT.details-nav`, `D-ACCT.winnability-summary`, `D-ACCT.winnability-factors`, `D-ACCT.recommendations`, `D-ACCT.communication`, `D-ACCT.policies-table`
- **Areas:** `src/app/features/account/`, `e2e/account-design.spec.ts`
- **Done when:**
  - AC-ACCT-23's e2e follows AD-13, and every region judges `match` or `minor` with `visual-check`.
  - The tablet layout from 768 to 1279 px (wrapping card rows, tables scrolling inside their card) and the Tab order across the page are checked in e2e.
- **Notes:** fixes only what the design comparison finds; behaviour changes are out of scope. It runs after every Ticket that changes the Account page (T-31, T-36, T-39), in the section layout of T-34.

### T-33 · write the readme

- **Commit:** `docs(readme)`
- **Blocked by:** T-05, T-20, T-32, T-40, T-41, T-44, T-46, T-48, T-49, T-51, T-53, T-54
- **Implements:** AC-DOC-01, AC-DOC-02, AC-DOC-03, AC-DOC-04, AC-TEST-02
- **Design Regions:** none
- **Areas:** `README.md`
- **Done when:**
  - The hosted URL is the Render service's (AD-01), with its sleep and reset caveats.
  - The folder map shows the section layout of AC-ARCH-08 and the path aliases of AC-ARCH-15.
  - The traceability table maps each Brief item in Spec § 9 Brief coverage, the `notes.md` items included, to one `file:line` link that exists on the PR's head.
  - The known gaps include the designs' colour contrast (DEC-34).
  - The README says how the code is kept readable: the lint limits and rules of AD-27 and the page checks of AD-28 and AD-39.
  - A PWA part says how to install the app (desktop, Android, iPad), what works offline and what doesn't, what the new-version prompt does, how to run `npm run e2e:pwa` (AD-33), and how to regenerate the icons (AD-35). It also says the service worker runs on the hosted build.
- **Notes:** runs last, after the move (T-34), account management (T-40), the readable-code cleanup (T-41), the Spec 0.3 Tickets (T-42 to T-46) and the Spec 0.4 Tickets (T-47 to T-54), so every link points at a final path.

### T-34 · move the code to the section layout

- **Commit:** `refactor(app)`
- **Blocked by:** T-05, T-20, T-22, T-24, T-25, T-27, T-30
- **Implements:** AC-ARCH-08, AC-ARCH-09, AC-ARCH-10, AC-ARCH-11, AC-ARCH-12, AC-ARCH-13, AC-ARCH-14, AC-ARCH-15, AC-ARCH-16, AC-ARCH-17
- **Design Regions:** none
- **Areas:** `src/app/core/`, `src/app/shared/`, `src/app/features/`, `src/app/app.*`, `src/main.ts`, `src/testing/`, `e2e/select-host/`, `e2e/support/`, `e2e/tsconfig.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.spec.json`, `eslint.config.js`, `playwright.config.ts`, `angular.json`
- **Seams:** the existing suite, unchanged: `npm run lint`, `npm test`, `npm run build` and `npm run e2e` pass before the first move and after the last, with the same test names.
- **Done when:**
  - The aliases and the import lint rules are set up as AD-19 says, and every import from another area or feature uses an alias, `e2e/select-host/` included.
  - The Dashboard is `dashboard.routes.ts`, `page/`, and the sections `portfolio-goals/` (with `components/goal-meter/`), `work-queue/` (with `components/work-queue-table/`, its store and models), `my-accounts/` (with `components/my-accounts-table/`, `components/paginator/`, its store and models), `quick-actions/` and `market-intelligence/`.
  - The Account page is `account.routes.ts`, `page/`, and the nine sections of DEC-39. Each child component sits in the folder of what uses it (`exposure-chart` in `performance-metrics/`; `message-card` and `reply-form` in `communication/`; `winnability-summary`, `winnability-factors` and `recommendations` in `account-details/`; `policy-dialog` and `policy-form` side by side in `policies-table/components/`, AD-18). A store one section uses moves into that section. The account store and whatever two sections share stay in the feature's `state/`, `models/` and `data/`.
  - `core/components/data-state/` moves to `shared/components/data-state/`, and the shell component to `core/shell/shell.component.*` (AC-ARCH-14).
  - Type declarations outside `models/` (such as `select.model.ts`, `field-error.model.ts`, `list-toolbar.model.ts` and `work-queue-row.ts`) move into a `models/` folder. Helper functions in `*.view.ts` and similar files become `<name>.utils.ts` (AC-ARCH-13, AC-ARCH-04).
  - The account store is provided in the account route's `providers` (AD-20), and the Account page component no longer injects it. Whatever the page read from it moves into the section that shows it (AC-ARCH-09).
- **Notes:** the Brief asks for this as one PR (notes.md §4), so it isn't split. It has ten ACs, but all are review, lint or ci checks of one mechanical change. Script the moves and the import rewrites (268 imports in 121 files climb three levels today) rather than editing by hand. No other Ticket that touches `src/app/` runs beside it. T-35 can, because it touches only `mock-api/`.
- **Follows:** T-01

### T-35 · serve the account endpoints

- **Commit:** `feat(mock-api)`
- **Blocked by:** T-01
- **Implements:** AC-MANAGE-18
- **Design Regions:** none
- **Areas:** `mock-api/`, `e2e/mock-api.spec.ts`
- **Seams:** the Mock API over HTTP, through Playwright's `request` fixture.
- **Done when:**
  - `mock-api/server.mjs`'s custom block serves the Data contract rows `accounts (check)`, `accounts (write rules)`, `accounts (delete)` and `accountOptions`, and the `concurrency` row for `/accounts/:id` (Spec § 6 Data contract, with DEC-38, DEC-40, DEC-41 and DEC-51). The 400 rules mirror AC-MANAGE-05, with `fields` keyed by the account's field names.
  - Every account in `seed.json` gains `version: 1` (DEC-38), and nothing else in the seed changes. `accountOptions` is computed from the seed's accounts at start (DEC-40), not stored.
  - The delete cascade removes the account's policies, messages, their replies (by `messageId`), attention items, recommendations, winnability record, winnability scores and work queue items.
  - `e2e/mock-api.spec.ts` covers each rule and follows AD-25.
- **Notes:** the header of `server.mjs` says feature Tickets never edit it; this Ticket is the Spec change that note asks for. It touches no app code, so it can run beside T-34.
- **Follows:** T-01

### T-36 · regenerate the client for accounts

- **Commit:** `feat(api)`
- **Blocked by:** T-34, T-35
- **Implements:** AC-MANAGE-15, AC-MANAGE-16
- **Design Regions:** none
- **Areas:** `openapi.yaml`, `src/app/api/generated/`, `src/app/features/dashboard/my-accounts/components/my-accounts-table/`, `src/app/features/account/performance-metrics/`, `src/app/features/account/account-details/`, `e2e/new-account.spec.ts`
- **Seams:** the My accounts table and the Loss Ratio card with null values as input; a new account's page in e2e.
- **Done when:**
  - `openapi.yaml` describes the account rows of Spec § 6 Data contract: `POST`, `PUT` and `DELETE` on `/accounts` with `If-Match`, 400 with `fields`, 409 and 404; `check-unique` with its 400; `accountOptions`; `version` on the account; and nullable `ratedPremium` and `lossRatio`. `npm run generate:api` regenerated the client, and `npm run check:api` passes.
  - Every place that reads `ratedPremium` or `lossRatio` compiles with them nullable and shows "N/A" for null, through the shared pipes and badges (DEC-47).
  - `e2e/new-account.spec.ts` creates an account with `POST /api/accounts` and opens its page. It checks that there are no console errors and that every panel without data shows its empty state, then deletes the account (AD-25).
- **Notes:** the seed already has an account without policies, attention items, recommendations or messages, so those empty states exist. A new account's empty winnability factors, its missing scores and its zero metrics are the new cases. A section outside Areas that fails is a Deviation.
- **Follows:** T-07

### T-37 · build the account form fields

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-08, T-36
- **Implements:** AC-MANAGE-05, AC-MANAGE-06, AC-MANAGE-07, AC-MANAGE-08, AC-MANAGE-17
- **Design Regions:** none
- **Areas:** `src/app/features/dashboard/my-accounts/components/account-form/`
- **Seams:** the validators as functions; the form component through Testing Library, with `HttpTestingController` and fake timers.
- **Done when:**
  - The form component takes an optional account as input, and emits the form value on Save and a cancel event, as the policy form does (T-29). The dialog and saving come in T-39 and T-40.
  - Segment, line, broker, underwriter and stage take their options from `GET /accountOptions` through the generated client. Status, appetite and winnability come from `account-form.constants.ts` (DEC-50).
  - Every select is `<app-select>`, and every field has a label and an `<app-field-error>`. The "not before today" renewal-date rule applies on add only.
  - The async validator calls the generated `check-unique` method after 300 ms and cancels the previous call; on edit it passes the account's own id as `excludeId`.
  - The form's text is under `dashboard.myAccounts.accountForm.*` (AD-04).

### T-38 · delete accounts from my accounts

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-36
- **Implements:** AC-MANAGE-01, AC-MANAGE-12, AC-MANAGE-13, AC-MANAGE-14
- **Design Regions:** none
- **Areas:** `src/app/features/dashboard/my-accounts/my-accounts.*`, `src/app/features/dashboard/my-accounts/components/my-accounts-table/`, `src/app/features/dashboard/my-accounts/components/delete-account-dialog/`, `src/app/features/dashboard/my-accounts/state/`, `src/app/features/dashboard/my-accounts/models/`, `src/app/core/data/`, `e2e/my-accounts-paging.spec.ts`, `e2e/delete-account.spec.ts`
- **Seams:** the My accounts store's delete with `HttpTestingController` (the row leaves at once, the refetch, the step back to the previous page, the rollback); the work queue reload; the toolbar and row menu with the role store faked.
- **Done when:**
  - "+ New" and the row menu's "Edit" and "Delete" follow the role store. "+ New" and "Edit" navigate to `/dashboard/accounts/new` and `/dashboard/accounts/:id/edit`, keeping My accounts' query params; T-39 adds those routes. The AC-DASH-19 toast and every test citing AC-DASH-19 are removed (superseded by AC-MANAGE-01).
  - The delete dialog opens from the row menu as AD-21 says. The backdrop doesn't close it (DEC-49). Its text is under `dashboard.myAccounts.deleteDialog.*`, and its Delete button uses the `color.danger` token.
  - Delete goes through the My accounts store (AD-24). After a successful delete it reloads the shared work queue (AD-23).
  - `e2e/delete-account.spec.ts` deletes, as an underwriter, an account the test created (AD-25).
- **Follows:** T-19

### T-39 · open the account dialog by role

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-31, T-37, T-38
- **Implements:** AC-MANAGE-02, AC-MANAGE-03, AC-MANAGE-04, AC-TEST-04
- **Design Regions:** none
- **Areas:** `src/app/features/dashboard/dashboard.routes.ts`, `src/app/features/dashboard/my-accounts/my-accounts.*`, `src/app/features/dashboard/my-accounts/components/account-dialog/`, `src/app/shared/components/routed-dialog/`, `src/app/core/auth/`, `src/app/features/account/account.routes.ts`, `src/app/features/account/data/`, `src/app/features/account/policies-table/components/policy-dialog/`, `e2e/account-dialog.spec.ts`
- **Seams:** the shared routed dialog with a test component and the router; the guard factory with the role store faked; the account dialog routes in e2e.
- **Done when:**
  - The routed dialog of AD-21 is extracted from `PolicyDialogRouting`, and the policy dialog runs on it with AC-POL-02's tests unchanged and green.
  - The guard factory of AD-22 is in `core/auth/`, and the policy form routes use it with AC-POL-03's tests unchanged and green.
  - `accounts/new` and `accounts/:id/edit` are child routes of `/dashboard` and open the account form (T-37) in the routed dialog. The edit route loads the account through the generated client with `SKIP_ERROR_TOAST` and handles a 404 as the account resolver does (DEC-43). Closing returns to `/dashboard` with My accounts' query params unchanged.
  - The My accounts store is provided in the Dashboard route's `providers` (AD-20), so the dialog reaches the same store in T-40.
  - `e2e/account-dialog.spec.ts` calls `checkPage` with the dialog open, and holds the viewer test of AC-TEST-04.
- **Notes:** the dialog emits the form value and a cancel; saving comes in T-40, as T-30 and T-31 split the policy form.
- **Follows:** T-30

### T-40 · save accounts optimistically

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-39
- **Implements:** AC-MANAGE-09, AC-MANAGE-10, AC-MANAGE-11, AC-TEST-03
- **Design Regions:** none
- **Areas:** `src/app/features/dashboard/my-accounts/state/`, `src/app/features/dashboard/my-accounts/components/account-dialog/`, `src/app/features/dashboard/my-accounts/components/account-form/`, `e2e/manage-accounts.spec.ts`
- **Seams:** the My accounts store's create and update with `HttpTestingController` (201 and 200, 400, 409, 412, 5xx).
- **Done when:**
  - Save goes through the My accounts store (AD-24). Create sends `POST` and refetches the current page. Update sends `PUT`, changes the row at once without a refetch (DEC-45), and rolls the row back on failure.
  - Errors show in the dialog (DEC-44): a 409 marks the account number, a 412 shows its message, a 400's `fields` mark their controls, and any other failure shows a general error message. The save result is announced (AC-A11Y-08).
  - `e2e/manage-accounts.spec.ts` runs AC-TEST-03 against the real Mock API and follows AD-25.

### T-41 · enforce the readable-code rules

- **Commit:** `refactor(app)`
- **Blocked by:** T-03, T-32, T-40
- **Implements:** AC-CODE-01, AC-CODE-02, AC-CODE-03, AC-CODE-04, AC-CODE-05, AC-CODE-06, AC-CODE-07, AC-CODE-08, AC-CODE-09
- **Design Regions:** none
- **Areas:** `eslint.config.js`, `eslint-rules/`, `src/`, `e2e/support/`, `e2e/select-host/`, `playwright.config.ts`, `ng-openapi.config.ts`
- **Seams:** ESLint run with the project config on small fixture sources, for the core rules; `RuleTester` for the local rules; the existing suite, unchanged, for the cleanup.
- **Done when:**
  - The rules are set up as AD-27 says, and `npm run lint` passes on the whole repo.
  - A spec in `src/testing/eslint-rules/` lints fixture sources with the project's config and shows each rule of AC-CODE-01 – AC-CODE-05 reporting a breaking case and passing a clean one; the two local rules have `RuleTester` cases.
  - The merged code meets the rules with no behaviour change. Module constants are renamed as DEC-55 says (`routes` → `APP_ROUTES`, `DASHBOARD_ROUTES`, `ACCOUNT_ROUTES`, `COMING_SOON_ROUTES`; `appConfig` → `APP_CONFIG`). The stores over 250 lines (`my-accounts.store.ts`, `messages.store.ts`, `policies-table.store.ts`) are split by concern (AC-CODE-06), keeping each store's public interface, so components and dialogs don't change. Over-long functions and nested ternaries are split into named helpers in `<name>.utils.ts`.
  - Every AC ID in a code comment is gone (AC-CODE-09): a comment that only named an AC is removed, and one that explained why keeps the why. AD and DEC references may stay.
  - `npm run lint`, `npm test`, `npm run build` and `npm run e2e` pass. Test names and assertions are unchanged; spec files change only their imports, to follow renames and splits.
- **Notes:** the Spec asks for this as one Ticket (Flagged for /plan), and the lint rules can't land without the cleanup, because CI would fail on `main`. Nine ACs, but all are lint or review checks of one mechanical change. A trial run of the core rules on 2026-12-09 found 23 findings in 15 files (8 long functions, 6 nested ternaries, 6 over complexity, 3 long files) and 7 constants to rename. Member order wasn't measured. The code comments hold 265 AC IDs: script that sweep. No other Ticket runs beside it (every Spec 0.3 Ticket is blocked by it), so later Tickets build under its rules from the start.
- **Follows:** T-03

### T-42 · fit exposure labels in the card

- **Commit:** `fix(account)`
- **Blocked by:** T-25, T-41
- **Implements:** AC-ACCT-24
- **Design Regions:** `D-ACCT.performance-metrics`
- **Areas:** `src/app/features/account/performance-metrics/`, `e2e/performance-metrics.spec.ts`
- **Seams:** the exposure chart with long and short line names as input; the card's and bars' boxes in e2e at 768, 1280 and 1920 px.
- **Done when:**
  - Each bar row is a flex row: the label takes its content width up to what's left after the 80 px minimum track (DEC-53), stays on one line with an ellipsis, and the track takes the rest. The chart's `<app-chart-table>` keeps the full labels.
  - The Exposure Distribution card has no fixed height, so it grows with its content, and its row of metric cards still wraps at tablet widths (AC-UI-05).
  - The e2e test seeds nothing new: it reads Maritime Logistics Corp's page and checks every label and bar is inside the card's border at the three widths. A long-label case comes from a unit test with a long line name as input.
  - `visual-check` still judges `D-ACCT.performance-metrics` `match` or `minor` at 1920 px (AC-ACCT-23).
- **Follows:** T-25

### T-43 · centre icons in their badges

- **Commit:** `fix(ui)`
- **Blocked by:** T-02, T-04, T-42
- **Implements:** AC-UI-11, AC-TEST-06
- **Design Regions:** `D-ACCT.policies-table`
- **Areas:** `e2e/support/page-checks.ts`, `src/app/shared/components/icon/`, `src/app/features/dashboard/`, `src/app/features/account/`, `e2e/page-checks.spec.ts`
- **Seams:** `checkPage` on `/dashboard` and `/accounts/:id`; the badge measurement on a `page.setContent` fixture.
- **Done when:**
  - Every badge on `/dashboard` and `/accounts/:id` (a round or square shape holding one icon: the line-of-business circles, the metric card, Needs Attention, step and compliance icons, and any other) carries `data-check="badge"` (AD-28). Initials avatars are not badges (DEC-61).
  - `checkPage` gains the badge check: at 768, 1280 and 1920 px, it fails when a marked badge's icon centre is more than 1 px from the badge's centre, naming the page, width and badge. `e2e/page-checks.spec.ts` proves it on a `page.setContent` fixture: it fails for an icon offset by 2 px and passes for a centred one.
  - The fix is made once where the cause is shared (such as `<app-icon>`'s host display, which leaves a baseline gap under an inline SVG), and per badge only where a badge's own markup is off. The icon component's existing tests stay green.
  - The `checkPage` calls already in `e2e/dashboard.spec.ts` and `e2e/account.spec.ts` pass with the new check.
- **Notes:** blocked by T-42 because both touch `performance-metrics/`.
- **Follows:** T-04

### T-44 · check text stays inside its card

- **Commit:** `test(e2e)`
- **Blocked by:** T-02, T-43
- **Implements:** AC-TEST-05
- **Design Regions:** none
- **Areas:** `e2e/support/page-checks.ts`, `src/app/features/dashboard/`, `src/app/features/account/`, `src/app/shared/components/`, `e2e/page-checks.spec.ts`
- **Seams:** `checkPage` on `/dashboard` and `/accounts/:id`; the card measurement on `page.setContent` fixtures.
- **Done when:**
  - Every card on `/dashboard` and `/accounts/:id` carries `data-check="card"` (AD-28): the section cards, the Exposure Distribution and other metric cards, the policy cards, the Account Details inner cards and the message cards.
  - `checkPage` gains the card check: at 768, 1280 and 1920 px it measures each text node (through a `Range`) and each icon inside a marked card by its visible box, as DEC-52 says. The box is cut to every clipping ancestor (`overflow` other than `visible`) between it and the card, and to the text's own box when it ends in an ellipsis. The check fails when that box extends past the card's border box, naming the page, width, card and text. Text outside any card and overlays aren't checked.
  - `e2e/page-checks.spec.ts` proves it on `page.setContent` fixtures: it fails for a label that overflows its card, and passes for text clipped by a scroll container inside the card and for text cut with an ellipsis.
  - Whatever the check finds on the two pages is fixed in the section that holds it, without changing behaviour. `visual-check` still judges each region it touches `match` or `minor` at 1920 px.
- **Notes:** blocked by T-43 because both edit `page-checks.ts` and section markup. A defect it finds in the shell is outside its Areas: report it as a Deviation.
- **Follows:** T-02

### T-45 · centre the content on wide screens

- **Commit:** `feat(shell)`
- **Blocked by:** T-11, T-13, T-41
- **Implements:** AC-UI-12
- **Design Regions:** `D-DASH.header`, `D-DASH.nav`
- **Areas:** `src/styles/theme.css`, `src/app/core/shell/`, `e2e/wide-screen.spec.ts`
- **Seams:** the header, nav and `main` content boxes in e2e at 1920 and 2560 px.
- **Done when:**
  - The content column is built as AD-30 says.
  - `e2e/wide-screen.spec.ts`, at 2560 px on `/dashboard` and `/accounts/:id`: the header's background and divider span the window; the header's content, the navigation bar's content and the page content are each at most 1920 px wide, with left and right margins equal within 1 px. At 1920 px every one of those boxes is where it is today: the existing design e2e (`e2e/dashboard-design.spec.ts`, `e2e/account-design.spec.ts`) pass unchanged.
- **Follows:** T-11

### T-46 · animate page transitions

- **Commit:** `feat(shell)`
- **Blocked by:** T-01, T-45
- **Implements:** AC-UI-13, AC-UI-14, AC-UI-15
- **Design Regions:** none
- **Areas:** `src/app/app.config.ts`, `src/app/core/navigation/`, `src/app/core/shell/shell.component.*`, `src/styles.css`, `src/styles/page-transition.css`, `e2e/page-transition.spec.ts`
- **Seams:** the `onViewTransitionCreated` callback as a function, with fake transition and route snapshots and a stubbed `matchMedia`; the router config read in a unit test; in e2e, a spy on `document.startViewTransition` through `page.addInitScript`.
- **Done when:**
  - The page transition is built as AD-29 says.
  - Unit tests show the callback skips a query-param-only change, a routed dialog's opening and closing, and any change under reduced motion, and lets a page change run.
  - `e2e/page-transition.spec.ts` checks that Dashboard → Account page starts a transition and runs it to the end. It checks that a My accounts filter change and opening the account dialog skip it (AC-UI-14), and that the header and navigation bar have no `view-transition-name`. It navigates Dashboard → Account page → Dashboard with reduced motion on and off, and again with `document.startViewTransition` removed, with no console error (AC-UI-15).
  - The routed dialogs keep their own open and close animation, unchanged.
- **Follows:** T-01

### T-47 · check that sections never overlap

- **Commit:** `test(e2e)`
- **Blocked by:** T-44
- **Implements:** AC-TEST-07
- **Design Regions:** none
- **Areas:** `e2e/support/section-check.ts`, `e2e/support/page-checks.ts`, `e2e/support/stretch-api.ts`, `e2e/section-check.spec.ts`
- **Seams:** `checkSections` on `page.setContent` fixtures; `stretchApi` against the real Mock API.
- **Done when:**
  - `checkSections` and `stretchApi` are built as AD-39 says, and `checkSections` finds sections as AD-36 says.
  - `e2e/section-check.spec.ts` proves `checkSections` on fixtures. It fails for a card that spills past its section over the next one (the notes.md case, where the card check passes), and its message names the page, the viewport size and both sections. It passes for content clipped by a scroll container inside a section, for an overlay outside every section, and for sections that touch edge to edge. It fails for a page with fewer than two marked sections.
  - The same spec shows `stretchApi` at work on one list endpoint and one record. The list comes back with three times the rows, unique `id`s and the matching `X-Total-Count`, and its named text fields are longer. A write passes through unchanged.
  - Nothing calls `checkSections` on `/dashboard` or `/accounts/:id` yet (T-48 and T-49 do), so `main` stays green.
- **Notes:** `page-checks.ts` only re-exports the new check, so it stays within the lint limits of AD-27.
- **Follows:** T-44

### T-48 · let account sections grow with content

- **Commit:** `fix(account)`
- **Blocked by:** T-47
- **Implements:** AC-UI-16, AC-UI-17, AC-PERF-06, AC-TEST-08
- **Design Regions:** `D-ACCT.details-nav`, `D-ACCT.communication`, `D-ACCT.policies-table`
- **Areas:** `src/app/features/account/`, `e2e/account-sections.spec.ts`
- **Seams:** the page component's slots and placeholders through Testing Library; `checkSections` on `/accounts/:id` in e2e, with the seed and with `stretchApi`.
- **Done when:**
  - The Account page follows AD-32. `SLOT_HEIGHTS_PX` sets every slot's `min-height`, and the placeholders of the three `@defer` blocks keep it as their `height`. The fixed heights on section cards that hold growing content (Needs Attention, Account Status, Compliance, Policies cards, Communication, Policies table and Account Details) become minimums or go, and only the inner scroll containers of DEC-62 keep a bound.
  - All nine sections carry the markers of AD-36.
  - `e2e/account-sections.spec.ts` runs `checkSections` on Maritime Logistics Corp's page with the seed (AC-UI-16) and again under `stretchApi` (AC-TEST-08).
  - The page component's tests that cite the superseded AC-PERF-01 cite AC-PERF-06 instead. A unit test shows each slot's design height is a `min-height`, not a `height` (AC-UI-17).
  - At 1920 px with the seed, `e2e/account-design.spec.ts` passes unchanged, and `checkPage` and `checkCards` still pass. `visual-check` judges every Account page region `match` or `minor` (AC-UI-17, AC-ACCT-23).
- **Notes:** the Design Regions are the three sections whose heights AC-PERF-06 names; the design e2e and `visual-check` guard the rest. A section outside the Account page that fails is a Deviation.
- **Follows:** T-21

### T-49 · let dashboard sections grow with content

- **Commit:** `fix(dashboard)`
- **Blocked by:** T-47
- **Implements:** AC-UI-16, AC-UI-17, AC-TEST-08
- **Design Regions:** `D-DASH.work-queue`, `D-DASH.portfolio-goals`, `D-DASH.quick-actions`, `D-DASH.market-intelligence`, `D-DASH.my-accounts`
- **Areas:** `src/app/features/dashboard/`, `e2e/dashboard-sections.spec.ts`
- **Seams:** `checkSections` on `/dashboard` in e2e, with the seed and with `stretchApi`; the page component's slots through Testing Library.
- **Done when:**
  - The Dashboard follows AD-32. The Work Queue slot and the fixed heights of Portfolio goals, Quick actions, Market intelligence and My accounts become minimums or go. The Work Queue rows keep their inner scroll (DEC-62), and the top grid's rows grow with the tallest section in them.
  - All five sections carry the markers of AD-36.
  - `e2e/dashboard-sections.spec.ts` runs `checkSections` on `/dashboard` with the seed (AC-UI-16) and again under `stretchApi` (AC-TEST-08), with My accounts' default paging.
  - A unit test shows the Work Queue slot's design height is a `min-height`, not a `height` (AC-UI-17).
  - At 1920 px with the seed, `e2e/dashboard-design.spec.ts` passes unchanged, and `checkPage` and `checkCards` still pass. `visual-check` judges every Dashboard region `match` or `minor` (AC-UI-17, AC-DASH-21).
- **Notes:** runs beside T-48; the two share no file.
- **Follows:** T-12

### T-50 · add the service worker

- **Commit:** `feat(pwa)`
- **Blocked by:** T-05, T-46
- **Implements:** AC-PWA-06, AC-PWA-07, AC-PWA-08, AC-TEST-09, AC-PERF-07
- **Design Regions:** none
- **Areas:** `package.json`, `package-lock.json`, `angular.json`, `ngsw-config.json`, `src/app/app.config.ts`, `src/app/core/service-worker/`, `hosting/`, `playwright.config.ts`, `playwright.pwa.config.ts`, `scripts/serve-pwa.mjs`, `e2e/pwa/support/`, `e2e/pwa/service-worker.spec.ts`, `e2e/no-service-worker.spec.ts`, `.github/workflows/ci.yml`, `.gitignore`, `.prettierignore`, `eslint.config.js`
- **Seams:** the service-worker provider factory with dev mode on and off; the hosting server's content types in `hosting/server.test.mjs`; the production build in `e2e/pwa/`.
- **Done when:**
  - `@angular/service-worker` is installed as AD-31 says. The build and the worker are set up as AD-37 says, with the provider made by a function in `src/app/core/service-worker/` that a unit test calls with dev mode on and off (AC-PWA-06).
  - The PWA e2e run is set up as AD-33 says, and `deployNewVersion()` as AD-34 says, proven by a test that sees `ngsw.json`'s hash change. `tmp/` is ignored by git, Prettier and ESLint.
  - `e2e/pwa/service-worker.spec.ts` checks that the worker registers and controls the page (AC-PWA-06). After one online visit to `/dashboard` and `/accounts/:id` (deferred sections revealed), it goes offline and reloads each page, and sees the app frame and the last loaded data (AC-PWA-07, AC-PWA-08). Online, it checks that an `/api` `GET` reaches the network first.
  - `e2e/no-service-worker.spec.ts` (dev server) checks that the page has no service-worker controller.
  - `hosting/server.test.mjs` covers the `.webmanifest` content type.
  - The PR body records the initial bundle's estimated transfer size from `ng build` on `main` before this PR and on its head. That first figure is the baseline every later PWA Ticket compares against (AC-PERF-07).
- **Notes:** the manifest and icons come in T-51, so Chrome's install criteria aren't met yet. Once merged, the hosted build on Render runs the service worker.
- **Follows:** T-05

### T-51 · make the app installable

- **Commit:** `feat(pwa)`
- **Blocked by:** T-50
- **Implements:** AC-PWA-01, AC-PWA-02, AC-PWA-03, AC-PWA-04, AC-PWA-05
- **Design Regions:** none
- **Areas:** `scripts/app-icon/`, `public/icons/`, `public/favicon.ico`, `public/manifest.webmanifest`, `src/index.html`, `e2e/pwa/installable.spec.ts`
- **Seams:** the production build in `e2e/pwa/`, with Chromium's DevTools protocol for installability.
- **Done when:**
  - The icons are generated as AD-35 says, and Angular's default `favicon.ico` is gone.
  - `public/manifest.webmanifest` holds the fields of AC-PWA-01 and points at `/icons/`. `src/index.html` has the title, the manifest link, the favicon, the `apple-touch-icon` and the meta tags of AC-PWA-04.
  - `e2e/pwa/installable.spec.ts` checks the manifest link, its fields and each icon's real pixel size (read from the PNG), the title, and the iOS meta tags. Through a CDP session it checks that `Page.getInstallabilityErrors` returns none (AC-PWA-05).
  - The PR body shows the 192, maskable 512 and favicon renders for review (AC-PWA-02).
- **Follows:** T-01

### T-52 · show the offline banner

- **Commit:** `feat(shell)`
- **Blocked by:** T-45, T-50
- **Implements:** AC-PWA-10, AC-PWA-11
- **Design Regions:** none
- **Areas:** `src/app/core/network/`, `src/app/core/shell/`, `src/app/shared/directives/offline-disabled/`, `e2e/pwa/offline-banner.spec.ts`
- **Seams:** `NetworkStatus` with dispatched window events; the banner and the directive through Testing Library with `NetworkStatus` faked.
- **Done when:**
  - `NetworkStatus`, the banner and `[appOfflineDisabled]` are built as AD-38 says. Online, the banner isn't rendered.
  - Unit tests: `NetworkStatus` follows `offline` and `online`; the banner appears and goes (AC-PWA-10). The directive on a test button, while offline, sets `aria-disabled`, keeps the button focusable, swallows click, Enter and Space, and shows the tooltip linked by `aria-describedby` on hover and on focus. Online it does none of that (AC-PWA-11).
  - `e2e/pwa/offline-banner.spec.ts`: after one online visit, going offline shows the banner with the last loaded data on both pages, and going online again removes it.
  - The PR body states the bundle size against T-50's baseline (AC-PERF-07).
- **Notes:** T-53 puts the directive on the write actions.
- **Follows:** T-11

### T-53 · disable changes while offline

- **Commit:** `feat(app)`
- **Blocked by:** T-48, T-49, T-52
- **Implements:** AC-PWA-09, AC-PWA-11
- **Design Regions:** none
- **Areas:** `src/app/shared/components/list-toolbar/`, `src/app/shared/components/menu/`, `src/app/features/dashboard/my-accounts/`, `src/app/features/account/policies-table/`, `src/app/features/account/account-details/components/recommendations/`, `src/app/features/account/communication/`, `e2e/pwa/offline-writes.spec.ts`
- **Seams:** each section's component with `NetworkStatus` faked and `HttpTestingController`; the production build offline in `e2e/pwa/`.
- **Done when:**
  - Every control DEC-68 lists carries `[appOfflineDisabled]`. "+ New" and the row menu items get it through the list toolbar's and the menu's input (AD-38). A form dialog that is open when the connection drops stays open with Save disabled.
  - Unit tests per section: offline, each control is `aria-disabled` and sends no request when clicked; online, it works as before.
  - `e2e/pwa/offline-writes.spec.ts`, as an underwriter, offline: each listed control is `aria-disabled`, focusable and shows the tooltip. Trying to save a policy, delete an account and send a reply sends no `POST`, `PUT`, `PATCH` or `DELETE`, page or worker. Back online the controls work again and nothing is replayed (AC-PWA-09). It follows AD-25.
  - The PR body states the bundle size against T-50's baseline (AC-PERF-07).
- **Follows:** T-40

### T-54 · prompt to reload a new version

- **Commit:** `feat(shell)`
- **Blocked by:** T-44, T-52
- **Implements:** AC-PWA-12, AC-PWA-13
- **Design Regions:** none
- **Areas:** `src/app/core/updates/`, `src/app/core/shell/`, `src/app/shared/components/toast/`, `e2e/pwa/update.spec.ts`, `e2e/pwa/online.spec.ts`
- **Seams:** the prompt through Testing Library with a fake `SwUpdate` and the page reload behind an injectable function; the production build in `e2e/pwa/`.
- **Done when:**
  - `src/app/core/updates/` listens to `SwUpdate.versionUpdates` for `VERSION_READY`. It shows the prompt in the toast region (AC-UI-08), styled from tokens like a toast and without auto-dismiss. Reload calls `activateUpdate()` and then reloads. Dismiss hides the prompt until the next new version (DEC-70). With `SwUpdate` disabled (the dev server) it does nothing.
  - Unit tests cover each of those, and show other version events leave the prompt hidden.
  - `e2e/pwa/update.spec.ts` deploys a new version as AD-34 says, waits for the prompt, presses Reload and sees the page served from the new version.
  - `e2e/pwa/online.spec.ts`, online on `/dashboard` and `/accounts/:id`, sees neither the banner nor the prompt (AC-PWA-13). The design e2e at 1920 px pass unchanged, and `visual-check` still judges both pages' regions `match` or `minor`.
  - The PR body states the bundle size against T-50's baseline, and the PWA work's total stays within 5 kB (AC-PERF-07).
- **Follows:** T-06

### T-55 · build the shared loading skeleton

- **Commit:** `feat(shared)`
- **Blocked by:** T-44, T-45
- **Implements:** AC-UI-18, AC-UI-19, AC-UI-20, AC-UI-21, AC-TEST-10
- **Design Regions:** none
- **Areas:** `src/app/shared/components/data-state/`, `src/app/core/motion/`, `src/styles/theme.css`, `src/testing/`, `e2e/support/slow-api.ts`, `e2e/support/skeleton-check.ts`, `e2e/skeleton-check.spec.ts`, `e2e/skeleton.spec.ts`
- **Seams:** `app-skeleton` and `app-data-state` through Testing Library with a fake `ReducedMotion`; `ReducedMotion` with a fake `matchMedia`; `checkSkeletons` on `page.setContent` fixtures; `slowApi` against the real Mock API.
- **Done when:**
  - The skeleton is built as AD-42 says, `ReducedMotion` as AD-41 says, and `slowApi` and `checkSkeletons` as AD-40 says.
  - Unit tests, for each shape: a heading bar, then rows or lines filling the given height, never one solid block, on a card with the surface fill, border and card radius (AC-UI-18). The skeleton keeps the given height, `role="status"`, `aria-busy="true"` and the translated label, and its blocks are hidden from assistive technology (AC-UI-20). The shimmer band is there when `reduced()` is `false` and absent when it is `true` (AC-UI-19). `app-data-state` passes `skeletonShape` to the skeleton (AC-UI-21), and its error and empty tests pass unchanged (AC-UI-20).
  - `e2e/skeleton-check.spec.ts` proves `checkSkeletons` on fixtures (AC-TEST-10). It passes for blocks whose colour differs from their card. It fails for blocks coloured like the card, and for a named section that never shows a skeleton, and its message names the section. The same spec shows that `slowApi` delays a `GET` by at least its delay and still returns the Mock API's body.
  - `e2e/skeleton.spec.ts`, on `/dashboard` under `slowApi`: with no motion preference, a skeleton's shimmer band runs an animation. With `page.emulateMedia({ reducedMotion: 'reduce' })` there is no band, and the blocks are still visible (AC-UI-19).
  - The PR body shows a screenshot of a `rows` and a `lines` skeleton for review (AC-UI-18).
- **Notes:** the sections keep the default shape until T-56 and T-57 give them theirs and their markers, so nothing calls `checkSkeletons` on a page yet and `main` stays green.
- **Follows:** T-06

### T-56 · show skeletons on the dashboard

- **Commit:** `feat(dashboard)`
- **Blocked by:** T-53, T-55
- **Implements:** AC-DATA-11, AC-UI-21, AC-TEST-10
- **Design Regions:** `D-DASH.work-queue`
- **Areas:** `src/app/features/dashboard/`, `e2e/dashboard-skeletons.spec.ts`
- **Seams:** the Work Queue store with the cached work queue faked; the section components through Testing Library with `HttpTestingController`; `checkSkeletons` on `/dashboard` under `slowApi`.
- **Done when:**
  - The Work Queue store exposes the cached work queue's loading and error states and a retry. The Work Queue card shows the shared block states through `app-data-state` (AC-DATA-11). While the work queue loads, it shows the `rows` skeleton at its slot's design height. When the load fails, it shows the error with Retry, and Retry asks the cached work queue again. A tab with no items shows the shared empty state. Tab counts and rows still come from the one cached request.
  - Work Queue, My accounts and Market intelligence use `rows`, and Portfolio goals uses `lines` (DEC-77). All four carry the marker of AD-40.
  - Unit tests: the Work Queue's skeleton, its error with Retry, and an empty tab (AC-DATA-11). Each section passes its shape (AC-UI-21).
  - `e2e/dashboard-skeletons.spec.ts` runs `checkSkeletons` on `/dashboard` under `slowApi` with the Dashboard names (AC-TEST-10).
  - At 1920 px with the seed, `e2e/dashboard-design.spec.ts`, `checkPage`, `checkCards` and `checkSections` pass unchanged. `visual-check` judges `D-DASH.work-queue` `match` or `minor`.
- **Notes:** runs beside T-57; the two share no file.
- **Follows:** T-16

### T-57 · show skeletons on the account page

- **Commit:** `feat(account)`
- **Blocked by:** T-53, T-55
- **Implements:** AC-PERF-06, AC-UI-21, AC-TEST-10
- **Design Regions:** none
- **Areas:** `src/app/features/account/`, `e2e/account-skeletons.spec.ts`
- **Seams:** the page component's `@defer` placeholders through Testing Library with `DeferBlockBehavior.Manual`; each section component through Testing Library; `checkSkeletons` on `/accounts/:id` under `slowApi`.
- **Done when:**
  - The eight Account page loading sections of DEC-75 take the shape DEC-77 gives them: `lines` for Exposure Distribution and Winnability summary, `rows` for the others. Each carries the marker of AD-40.
  - The `@placeholder` blocks of Account Details, Communication and the Policies table hold `app-skeleton` at the section's design height (DEC-76). Account Details uses `lines` and the other two use `rows`. Each placeholder keeps its `data-placeholder` and its margin. The Communication and Policies table placeholders carry those sections' markers, so the e2e check passes whether it catches the code or the data loading.
  - Unit tests: each placeholder shows the skeleton at its design height (AC-PERF-06, AC-UI-21). Each section passes its shape (AC-UI-21).
  - `e2e/account-skeletons.spec.ts` opens Maritime Logistics Corp's page under `slowApi`. It checks the loading sections the page shows first, then scrolls to each deferred section and checks the loading sections in it, all with `checkSkeletons` and the Account page names (AC-TEST-10).
  - At 1920 px with the seed, `e2e/account-design.spec.ts`, `checkPage`, `checkCards` and `checkSections` pass unchanged. `visual-check` still judges every Account page region `match` or `minor`.
- **Notes:** the parts the resolver loads (the Account header, the metric cards, Account Status, Compliance) and Quick actions stay as they are (DEC-75). Runs beside T-56.
- **Follows:** T-21

### T-58 · trace loading skeletons in the readme

- **Commit:** `docs(readme)`
- **Blocked by:** T-33, T-56, T-57
- **Implements:** AC-DOC-03
- **Design Regions:** none
- **Areas:** `README.md`
- **Done when:**
  - The traceability table maps each `notes.md` loading-skeletons item in Spec § 9 Brief coverage to one `file:line` link that exists on the PR's head.
  - The part on keeping the code readable names the skeleton check of AD-40 beside the page checks of AD-28 and AD-39.
  - Every README link into a file that T-55 to T-57 changed still points at the line it names.
- **Follows:** T-33

## 5. Spec gaps

None.

## 6. Changelog

| Version | Date | Spec | Change |
|---|---|---|---|
| 1 | 2026-12-08 | 0.1 | First Plan. |
| 2 | 2026-12-09 | 0.1 → 0.2 | AC-ARCH-02 → AC-ARCH-08, AC-ARCH-03 → AC-ARCH-12, AC-ARCH-09 – AC-ARCH-17, DEC-39, DEC-48; AC-DASH-19 → AC-MANAGE-01, AC-MANAGE-01 – AC-MANAGE-18, AC-TEST-03, AC-TEST-04, DEC-36, DEC-37, DEC-38, DEC-40 – DEC-47, DEC-49 – DEC-51, the accounts rows of the Data contract. AD-06 superseded by AD-20; added AD-18, AD-19, AD-21 – AD-25. edited: T-31, T-32, T-33; added: T-34 (follows T-01), T-35 (follows T-01), T-36 (follows T-07), T-37, T-38 (follows T-19), T-39 (follows T-30), T-40. |
| 3 | 2026-12-09 | 0.2 → 0.3 | AC-ACCT-24, DEC-53; AC-UI-11, AC-TEST-05, AC-TEST-06, DEC-52, DEC-61; AC-UI-12, DEC-60; AC-UI-13 – AC-UI-15, DEC-58; AC-CODE-01 – AC-CODE-09, AC-ARCH-04 and AC-ARCH-13 → AC-CODE-05, DEC-54 – DEC-57, DEC-59. AD-18 superseded by AD-26; added AD-27, AD-28 (asked), AD-29, AD-30; cross-cutting ACs updated. edited: T-33; added: T-41 (follows T-03), T-42 (follows T-25), T-43 (follows T-04), T-44 (follows T-02), T-45 (follows T-11), T-46 (follows T-01). |
| 4 | 2026-12-10 | 0.3 → 0.4 | AC-UI-16, AC-UI-17, AC-TEST-07, AC-TEST-08, AC-PERF-01 → AC-PERF-06, DEC-62 – DEC-65; AC-PWA-01 – AC-PWA-13, AC-PERF-07, AC-TEST-09, DEC-66 – DEC-72. AD-03 superseded by AD-31, AD-05 superseded by AD-32; added AD-33 – AD-36 (asked), AD-37 – AD-39; cross-cutting ACs updated. edited: T-33; added: T-47 (follows T-44), T-48 (follows T-21), T-49 (follows T-12), T-50 (follows T-05), T-51 (follows T-01), T-52 (follows T-11), T-53 (follows T-40), T-54 (follows T-06). |
| 5 | 2026-12-10 | 0.4 → 0.5 | AC-UI-18 – AC-UI-21, AC-TEST-10, DEC-73 – DEC-77; AC-DATA-11, AC-A11Y-08 and AC-PERF-06 made concrete. Added AD-40, AD-41 (asked), AD-42; cross-cutting ACs updated. added: T-55 (follows T-06), T-56 (follows T-16), T-57 (follows T-21), T-58 (follows T-33). |
