# Notes: code organisation

These notes change how the code is organised. Where they differ from the folder rules (AC-ARCH-02, AC-ARCH-03), they replace them. Everything else in the Brief stands.

## 1. Organise each feature by page section

A feature folder holds its route file, its page, and one folder per **section** of that page. A section is a block of the page with its own title or slot in the design: Portfolio goals, Work queue, My accounts, Quick actions, Market intelligence on the Dashboard; the header, Needs attention, Account status, Compliance, Account details, Performance metrics, Policy cards, Communication and Policies on the Account page.

    src/app/
      core/                           app-wide, created once
        auth/
        http/<interceptor>/
        data/
        shell/
          shell.component.ts|html|spec.ts
          components/<name>/
      shared/                         reusable, knows no feature
        components/<name>/
        pipes/<name>/
        models/
      features/<feature>/
        <feature>.routes.ts
        page/
          <feature>-page.component.ts|html|spec.ts
        <section>/
          <section>.component.ts|html|spec.ts
          <section>.constants.ts      (when needed)
          <section>.utils.ts          (when needed)
          components/<child>/<child>.component.ts|html|spec.ts
          models/<section>.model.ts
          state/<section>.store.ts
        models/  state/  data/        only what two or more sections share

For example, the Dashboard becomes:

    features/dashboard/
      dashboard.routes.ts
      page/dashboard-page.component.*
      portfolio-goals/   components/goal-meter/
      work-queue/        components/work-queue-table/   models/   state/
      my-accounts/       components/my-accounts-table/  components/paginator/  models/  state/
      quick-actions/     models/
      market-intelligence/

## 2. Rules

1. The page component only lays out the sections. It holds no data logic.
2. A section owns everything only it uses: child components, models, store, constants and helpers, all inside its folder.
3. What two or more sections of one feature use moves up to the feature's `models/`, `state/` or `data/` (resolvers, guards, validators, fixtures). What two or more features use moves to `shared/` (UI, pipes, models) or `core/` (app-wide services and stores).
4. A section never imports from another section's folder. If it needs something there, that thing moves up as rule 3 says.
5. Every component has its own folder named after it, with its template and spec beside it. A section's main component sits at the root of the section folder; every other component sits in `components/<name>/` inside the folder of whatever uses it.
6. A `.component.ts` file holds only the component. Constants go in `<name>.constants.ts` and helper functions in `<name>.utils.ts` beside it; `interface` and `type` declarations go in `models/` (as AC-ARCH-04 already says).
7. `shared/components/` holds reusable UI. The block states component (`data-state`, now in `core/components/`) moves there. `core/` keeps no reusable UI, only the shell.

A file in the place these notes give is not a deviation.

## 3. Path aliases

Imports use path aliases instead of climbing folders with `../`:

| Alias | Points to |
|---|---|
| `@core/*` | `src/app/core/*` |
| `@shared/*` | `src/app/shared/*` |
| `@features/*` | `src/app/features/*` |
| `@api/*` | `src/app/api/generated/*` |
| `@env/*` | `src/environments/*` (if the app has it) |
| `@testing/*` | `src/testing/*` |

1. The aliases are set once in `tsconfig.json` (`paths`) and work everywhere the code is compiled or run: the build, the unit tests and the e2e tests.
2. An import from another top-level area (`core`, `shared`, `features`, `api`) or from another feature uses its alias, never `../`.
3. An import inside the same section, or from the section up to its own feature's `models/`, `state/` or `data/`, may use a short relative path (`./`, `../`), at most two levels up.
4. Lint enforces it: an import that climbs three or more levels (`../../../`) fails `npm run lint`.

## 4. The code already merged

Move the code already on `main` to this layout, and switch its imports to the aliases, in one Ticket that changes no behaviour: moves, renames and import updates only, with every test passing before and after. Tickets still to come follow the layout and the aliases from the start. The README Ticket comes after the move, so its file links point at the final paths.

# Notes: managing accounts from My accounts (underwriters)

An underwriter can add, edit and delete accounts from the Dashboard's My accounts table. A viewer can't. These notes replace AC-DASH-19 and the My accounts "+ New" part of DEC-05, and they extend DEC-20. No design exists for these dialogs: style them like the policy form dialog.

## 1. Who sees what

- Underwriter:
  - "+ New" on the My accounts toolbar opens the account form.
  - Each row's actions menu holds "Open account", "Edit" and "Delete".
- Viewer:
  - No "+ New" button.
  - The actions menu holds only "Open account".
- The form routes are guarded as the policy form routes are (DEC-09). A viewer who opens one by URL goes back to `/dashboard` with the toast "Only underwriters can edit accounts".

## 2. The account form (add and edit)

- A CDK dialog opened by the routes `/dashboard/accounts/new` and `/dashboard/accounts/:id/edit`, like the policy form (DEC-10).
  - Closing it returns to `/dashboard` with My accounts' query params unchanged.
  - The title "New account" or "Edit account" labels the dialog. Focus is trapped inside and restored on close.
  - Cancel, Escape and the backdrop close it.
- A Reactive Form. Every select is the existing custom select (ControlValueAccessor). The select options come from the Mock API (§4), not from arrays in the app.
- Fields and sync validators:

| Field | Control | Rules |
|---|---|---|
| Account name | text | required; trimmed; 2–100 characters |
| Account number | text | required; `^\d{5}$`; unique (async, below) |
| Segment | select | required |
| Line | select | required |
| Broker | select | required |
| Underwriter | select | required |
| Status | select | required; Active or Under review |
| Appetite | select | required; High, Medium or Cautious |
| Renewal date | date | required; a valid date; on add, not before today |
| Premium | number | required; whole dollars; 0 to 10,000,000,000 |
| Rated premium | number | optional; whole dollars; 0 to 10,000,000,000 |
| Loss ratio (%) | number | optional; 0 to 100, at most one decimal |
| Triage | number | required; whole number, 0 to 999 |
| Winnability | select | required; Very Strong, Strong, Medium or Weak |
| Stage | select | required; one of the stepper's steps; "Submitted" by default on add |
| Address line 1 | text | required; at most 100 characters |
| Address line 2 | text | required; at most 100 characters |

- **Async validator.** It checks the account number with `GET /accounts/check-unique?accountNumber=&excludeId=` after a 300 ms debounce. It shows "Checking…" while pending and "This account number is already in use" when the number isn't unique. On edit, `excludeId` is the account's own id.
- **Field messages.** Each invalid field, once touched or after a submit attempt, shows an inline message linked by `aria-describedby`, with `aria-invalid="true"` (as AC-POL-06).
- **Save.**
  - Save is disabled while the form is invalid or pending, and shows a loading state until the response.
  - Add: `POST /accounts`. On success the dialog closes, My accounts refetches its current page, and the toast "Account added" shows.
  - Edit: `PUT /accounts/:id` with `If-Match` set to the account's `version`. The row shows the change at once and reverts on failure. On success the dialog closes and the toast "Account updated" shows.
  - On failure the dialog stays open with an error message.
  - A 409 marks the account number "This account number is already in use".
  - A 412 shows "This account was changed elsewhere. Reload to see the latest."

## 3. Delete

- "Delete" opens a confirmation dialog: a CDK dialog with `role="alertdialog"`.
  - Title: "Delete <account name>?"
  - Text: "This also deletes its policies, messages and work queue items. This can't be undone."
  - Cancel has focus first; Delete is styled as danger.
- On Delete:
  - The row leaves the table at once, and `DELETE /accounts/:id` is sent with `If-Match`.
  - On success, the toast "Account deleted" shows and My accounts refetches the page so it fills back to 10 rows. If the page is now empty, it goes to the previous page.
  - On failure, the row comes back and the central error toast shows.
- Delete has no route.

## 4. Mock API

- `accounts` gain `version` (seeded 1). `If-Match` is accepted and ignored, and `version` keeps its value (as DEC-33).
- `GET /accountOptions` → `{ segments, lines, brokers, underwriters, stages }`, from the values the seed uses. The fixed lists (status, appetite, winnability) can stay in the app's form configuration.
- `GET /accounts/check-unique?accountNumber=&excludeId=`:
  - 200 `{ "unique": boolean }`;
  - 400 `{ "error": string }` without `accountNumber`;
  - registered before the router.
- `POST /accounts`:
  - 400 `{ "error": string, "fields": { <field>: string } }` when a required field is missing or out of range (the same rules as the form);
  - 409 when the account number is taken;
  - otherwise 201. The server sets `id`, `version: 1`, `owner` (the session's id), `logoUrl: null`, the four compliance items not done, `metrics` with zeros, and a `winnability` record for the new id with the chosen level, a score to match and empty factors.
- `PUT /accounts/:id`:
  - 400 and 409 as for `POST`;
  - 404 when the account doesn't exist.
- `DELETE /accounts/:id`:
  - 404 when absent;
  - otherwise 200. It also deletes the account's policies, messages and their replies, attention items, recommendations, winnability, winnability scores, and Work Queue items.
- A new account's Account page loads without errors. Panels with no data show their empty states.
- `openapi.yaml` describes all of it, and the generated client is regenerated with `generate:api` (AC-DATA-02, AC-DATA-03).

## 5. Text, accessibility and tests

- All text goes through ngx-translate (`en.json`).
- Toasts are announced as AC-A11Y-08 says. Menus follow AC-A11Y-06.
- Unit tests:
  - every validator, the async check and the 409/412 handling;
  - the optimistic edit and delete with their rollback;
  - the viewer's hidden controls.
- e2e, as an underwriter:
  - add an account and find it with the My accounts search;
  - edit its premium and see it in the row;
  - delete it and see it gone.
- e2e, as a viewer: no "+ New", Edit or Delete, and the form URL redirects with the toast.
- Place the files under `features/dashboard/my-accounts/` as the code-organisation notes say: `account-form/` and `delete-account-dialog/`, each with its own component folder.

# Notes: layout defects on the Account page

## Exposure Distribution: text runs outside the card
- Today each bar has a fixed 234 px track and a label that never wraps (`Environmental Liability: 71.4%`), inside a card with a fixed 178 px height. A long line name, or a narrower card, pushes the label past the card's right border.
- Fix: the track takes the space left over (flexible, with a sensible minimum) instead of a fixed width. The label stays on one line and truncates with an ellipsis when it can't fit, with the full text still in the accessible chart table. The card grows to fit its content instead of a fixed height. At 1920 px it still matches D-ACCT.performance-metrics.

## Policies table: icons not centred in their circles
- The line-of-business icon in each row sits in a 24 px round badge, but the icon isn't centred in it: it sits slightly off, because its wrapper is laid out as text rather than centred.
- Fix: the icon is centred horizontally and vertically in its badge, at every size the badge is used. The same applies to every icon placed inside a round or square badge anywhere in the app.

## A check that catches this class of defect
- An e2e check on `/dashboard` and `/accounts/:id`, at 768, 1280 and 1920 px: no visible text or icon extends outside the border of the card that contains it.
- An e2e check that a badge icon's centre is within 1 px of its badge's centre.
- Both run as part of the shared page checks, so later Tickets keep them green.

# Notes: wide screens

Above 1920 px wide, the app's content stays at most 1920 px wide and is centred in the window, not aligned to the left. The header and navigation bars keep their background across the full width, with their content centred in the same 1920 px column. At 1920 px and below nothing changes, so the design comparisons (AC-DASH-21, AC-ACCT-23) still hold. An e2e test at 2560 px checks that the left and right margins of the content are equal.

# Notes: animated route transitions

AC-UI-06 says route changes transition, but no route change is animated today. Make it concrete:

- Every navigation between routes (Dashboard, Account page, Coming soon pages) animates the outgoing and incoming page content with the router's View Transitions support (`withViewTransitions()`), as a fade with a short upward slide (opacity and transform only), 150–300 ms with `cubic-bezier(0.22, 1, 0.36, 1)`, as AC-UI-06 says.
- The header and navigation bar don't animate: only the page content below them changes.
- Routed dialogs (the policy and account dialogs) keep their own dialog animation, and opening or closing one doesn't run the page transition.
- With `prefers-reduced-motion: reduce`, the transition is skipped and pages switch instantly (as AC-UI-09).
- A browser without View Transitions support simply switches pages, with no error.
- Tests: a unit test that the router is provided with view transitions; an e2e test that navigating Dashboard → Account page → Dashboard works with reduced motion on and off.

# Notes: readable code

The code works, but it's hard to read. These rules apply from now on, and one cleanup Ticket brings the merged code in line.

## Lint limits (eslint.config.js; spec files and generated code excepted)
- `max-lines`: 250 per file; `max-lines-per-function`: 40; `complexity`: 10; `max-depth`: 3; `max-params`: 4.
- `no-nested-ternary`; `@typescript-eslint/explicit-function-return-type` on exported functions and public methods.
- `@typescript-eslint/member-ordering`: injected dependencies, then state, then computed values, then public methods, then private methods.
- `@typescript-eslint/naming-convention`: camelCase for functions and variables, PascalCase for types and classes, UPPER_CASE for module-level constants.

## Structure
- A component, service or store file holds only its class. Pure helper functions go in `<name>.utils.ts`, constants in `<name>.constants.ts`, types in `models/`. Nothing is declared between functions.
- A store over the limit is split by concern (for example: query state, the loading pipeline, mutations), each part small enough to read on one screen.
- One reactive style per flow: signals for state. RxJS only for HTTP and time-based operators, inside one clearly named pipeline.
- Names say what a thing is or does. No abbreviations other than common ones (`id`, `url`, `api`).
- Comments explain why, not what. AC IDs belong in test names, not in code comments.

## Review
- The reviewer treats a break of these rules in the PR's own changes as blocking, and a break in untouched code as a non-blocking note.

## The code already merged
- One Ticket with no behaviour change brings all merged code within these rules, before the README Ticket. The existing tests pass unchanged.
## Account page: sections overlap instead of pushing each other down

On the Account page (`/accounts/:id`), at some widths the Account Details section runs over the sections below it instead of pushing them down. On a laptop-sized window it covers the top of Communication. On iPad sizes it reaches down to the Policies table, so Communication is partly or fully hidden behind it. The other sections can do the same whenever their content is taller than in the design (policy cards wrapping, more table rows, long text).

The cause is that each section's slot on the page has a fixed height taken from the 1920 px design (Account Details 1138 px, Communication 818 px, Policies table 553 px, and so on). Below 1280 px, Account Details stacks into one column and grows taller than 1138 px, but its slot doesn't grow with it. The extra content spills out of the slot and is drawn over the sections that follow.

What I expect:
- Every section on the Account page is as tall as its content. A section never draws over another one, and the sections below it move down.
- This holds at every width from 768 px to 2560 px, including iPad sizes in both orientations: 768×1024, 820×1180, 1024×1366, 1180×820 and 1366×1024. It also holds with long text and with more rows than the seed data has.
- The heights from the design are only a minimum. They also stay as the size of a section's placeholder while it loads, so the page doesn't jump when a section appears.
- At 1920 px the page still matches the design.
- Check the Dashboard for the same problem and fix it the same way.

How to test it:
- Add an automatic page check that fails when any two sections on a page overlap. Run it on `/dashboard` and `/accounts/:id` at 768, 1024, 1280 and 1920 px and at the iPad sizes above, after scrolling so every lazily loaded section has rendered.
- The failure message names the page, the width and the two sections that overlap.
- The existing check that text stays inside its card doesn't catch this, because here the whole card spills past its section.

## Make the app a Progressive Web App

I want the app to work as a Progressive Web App (PWA): installable on desktop, Android and iPad, with the app's frame still loading when the network is gone.

What I expect:
- **Installable.**
  - The app has a web app manifest with name "Underwriting Workbench", short name "Workbench", start URL `/dashboard`, display `standalone`, theme and background colours taken from the design tokens, and icons in 192, 512 and maskable 512 px.
  - Make the icons from the app's logo.
  - The page title is "Underwriting Workbench" too; today it is "TestCddBoard".
  - Chrome and Edge offer "Install app", and on iPad "Add to Home Screen" gives the right icon and name (apple-touch-icon and the iOS meta tags).
- **Service worker.**
  - Use Angular's own service worker (`@angular/service-worker`, as `ng add @angular/pwa` sets up). It is registered only in production builds, so development is unchanged.
  - The app frame (HTML, JS, CSS, fonts, icons) is cached when installed, so the app opens offline.
- **Data while offline.**
  - API GET requests use a network-first strategy with a short timeout, then fall back to the last cached response.
  - Writes (POST, PUT, PATCH, DELETE) are never cached or replayed.
  - While offline, a clear banner says "You're offline: showing the last loaded data", and actions that change data are disabled, with a tooltip explaining why.
  - The banner goes away when the connection comes back.
- **Updates.** When a new version is deployed, the app shows "A new version is available" with a Reload button, instead of silently staying on the old version.
- **Nothing else changes.**
  - Behaviour and look online stay the same, and at 1920 px the pages still match the design.
  - The initial bundle must not grow by more than a few kB because of this.

How to test it:
- Add e2e tests that run against a production build served over HTTP. The dev server doesn't run the service worker.
- The tests check:
  - the manifest is linked and has the fields and icon sizes listed above;
  - the service worker registers and takes control of the page;
  - after one online visit, going offline and reloading `/dashboard` and `/accounts/:id` shows the app frame, the last loaded data and the offline banner;
  - a write while offline is blocked;
  - when the service worker reports a new version, the "new version" prompt appears and Reload loads it.
- Unit test the offline banner and the update prompt.
- Make sure CI runs these tests.
## Make loading skeletons visible

While a section loads, it's hard to tell anything is happening. The skeleton is one flat block in the same colour as the card that replaces it (`bg-surface`), and it only fades slightly with `animate-pulse`. On a light background it looks like an empty card, or like no skeleton at all.

What I expect:
- **Clearly a placeholder.** A loading section looks like a placeholder at a glance. It must not look like an empty card.
  - The skeleton uses a tone that contrasts with the card and page backgrounds, taken from the design tokens (for example `surface-sunken` or `border`). Don't add a new raw colour.
  - Inside the card, the skeleton has a few blocks with rounded corners that roughly follow the section's final layout: a heading bar, text lines, and rows for tables and lists. It is not one solid block.
- **Visible motion.** A soft shimmer moves across the skeleton from left to right, about every 1.5 s. Or the pulse is made strong enough to notice.
  - With `prefers-reduced-motion: reduce` the skeleton doesn't move, but it is still clearly visible.
- **Nothing else changes.**
  - The skeleton keeps the section's final height, so the page doesn't jump when the content appears.
  - It keeps `role="status"`, `aria-busy="true"` and its translated label.
  - The error and empty states are unchanged.
- One shared skeleton (in `data-state`) is used on both the Dashboard and the Account page. Don't add a separate version per section.

How to test it:
- Unit test the skeleton. It renders its inner blocks, keeps its height and ARIA attributes, and has the shimmer class, which is turned off under reduced motion.
- Add an e2e check that slows the API, then opens `/dashboard` and `/accounts/:id`. It checks that every loading section shows a skeleton whose colour differs from the card background.
