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
