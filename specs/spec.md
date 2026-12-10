---
spec: underwriting-workbench
version: 0.5
status: in-review
brief:
  - path: specs/🧪 Test Assignment Frontend.pdf
    sha256: 9cb1b47ea3918653e1742b0e7a7342557b756083f5252dfcd07440bdcc637544
  - path: specs/ACCOUNT GENERAL.svg
    sha256: 0e8da86599fc386404e379da2f90675e75adf1b9c7a3e80e22d07635831ea5e4
  - path: specs/DASHBOARD.svg
    sha256: 13490e06ac446233d24613338cbff32f7fc815b5427d165b2dce2df32c6ce29a
  - path: specs/note.md
    sha256: 8ca6c5276c26feeb699d932efcd3ce80cc72fc27882d9a2e33f6c592681ae99f
  - path: specs/notes.md
    sha256: dec12bee407865c0f92c2fccb2c73f95287da8675f9b33c71ed1b1f679a27072
approval:
  approved_by: themascor
  approved_at: 2026-12-10
  approved_version: 0.4
open_questions: 0
---

# Spec: Underwriting Workbench

## 1. Summary

An Angular single-page app for commercial insurance underwriters, built from two dark-theme designs: a **Dashboard** (work queue, portfolio goals, quick actions, market news and a filterable My accounts table, where underwriters add, edit and delete accounts) and an **Account page** (account header, performance metrics, policies, status and compliance, winnability analysis, communication and a policies table with an add/edit policy form). It installs as a Progressive Web App that opens offline with the last loaded data. All data comes from a json-server Mock API described by one OpenAPI file. The audience is the reviewers of a frontend test assignment, who score layout fidelity, Angular practice, data layer, forms, accessibility, tests and CI.

## 2. Scope

**In scope:**

- App shell: header (greeting, search, avatar with mock role switch) and navigation bar.
- Dashboard at `/dashboard`: Work Queue, Portfolio goals, Quick actions, Market intelligence, My accounts.
- Account page at `/accounts/:id`: breadcrumb and account header, Needs Attention, Performance Metrics, Policies cards, Account Status, Compliance & Documentation, Account Details (Winnability), Communication, Policies table.
- Policy form at `/accounts/:id/policies/new` and `/accounts/:id/policies/:policyId/edit`, a routed dialog guarded by role.
- Account form at `/dashboard/accounts/new` and `/dashboard/accounts/:id/edit`, a routed dialog guarded by role, and a delete-account confirmation dialog, both opened from My accounts (`notes.md`).
- A shared "Coming soon" page for the nav tabs whose screens aren't designed.
- The Mock API (json-server `0.17.4`), its seed data and one OpenAPI file, with an Angular client generated from it.
- Engineering rules from the Brief, `note.md` and `notes.md`: architecture, code organisation by page section, path aliases, data layer, state, forms, styling, motion, i18n, accessibility, performance, charts, tests and README.
- From `notes.md`: layout fixes on the Account page (Exposure Distribution, badge icons) with shared e2e checks that guard them, a centred content column above 1920 px, animated route transitions, and readable-code rules with their lint limits.
- From `notes.md`: sections that grow with their content on the Dashboard and the Account page, with a shared e2e check that no two sections overlap.
- From `notes.md`: the app as a Progressive Web App: web app manifest and app icon, Angular's service worker, offline reading of the last loaded data with an offline banner, and a new-version prompt.
- From `notes.md`: loading skeletons that read as placeholders at a glance, with a shimmer, one shared skeleton for every loading section of the Dashboard and the Account page.

**Out of scope:**

- Screens for Brokers, Submissions, Organizations, Goals & Rules and Admin, an accounts list, quick-action flows and the "View …" detail views: none is designed or described (DEC-05, DEC-06).
- The Account Details sections other than Winnability (Exposure Review & Suggested Coverage, Portfolio Strategy Alignment, Broker Analytics, Risk Assessment, Documents and Compliance): only Winnability is designed (DEC-21).
- Real authentication: the Brief asks for a mock role and a mock Authorization header only.
- Locales other than English: the Brief names none (DEC-25).
- Mobile layouts below 768 px: the Brief asks for desktop and tablet only.
- Rules the Pipeline template already enforces for every project, so no AC repeats them: strict TypeScript, ESLint with zero warnings, the npm scripts `start`, `start:api`, `build`, `lint`, `test`, `e2e`, and the CI jobs that run lint, test, build and e2e on every PR.
- The submission itself (sending links, the optional Loom demo), the AI-tools note, the rubric and the timebox: they describe how the work is judged, not what the app does.

**Flagged for /plan:**

- Hosting: deploy the app publicly with a reachable Mock API, and put the URL in the README (Brief "Hosting (Required)").
- Icon source: tracing the designs' outlined icons into `public/assets/icons/*.svg`, or picking a matching open icon set.
- Extracting the account logo (the PNG embedded in `ACCOUNT GENERAL.svg`) into an asset file.
- The `ng-openapi` generator configuration and the check that the generated client is current.
- Tailwind CSS setup on top of the template's `tokens.css`, and the ESLint rule (or script) that keeps raw strings out of templates.
- Moving the code already on `main` to the section layout and the path aliases (AC-ARCH-08 – AC-ARCH-17): one Ticket of moves, renames and import updates only, with every test passing before and after; Tickets still to come follow the layout from the start, and the README Ticket comes after the move so its file links point at the final paths (`notes.md` code organisation §4).
- How the path aliases reach the unit-test and e2e runners, and how the lint rule against `../../../` imports is written.
- Bringing the code already on `main` within the readable-code rules (AC-CODE-01 – AC-CODE-09): one Ticket with no behaviour change, whose existing tests pass unchanged, placed before the README Ticket (`notes.md` readable code, "The code already merged").
- How the shared page checks find cards and badges (AC-TEST-05, AC-TEST-06), how the member-order rule is written (DEC-54), and where the reduced-motion and unsupported-browser fallbacks of the route transition live.
- How the overlap check finds sections and measures them (AC-TEST-07, DEC-63), and how the stretched-data test builds its responses (AC-TEST-08, DEC-64).
- PWA build and test set-up: `ng add @angular/pwa` or a hand-written equivalent, the `ngsw-config.json` cache sizes and ages, how the PWA e2e tests build the app and serve it over HTTP (for example with `hosting/server.mjs`, which then needs the `.webmanifest` content type), how they make the service worker report a new version, and the CI step that runs them (AC-TEST-09).
- How the "UW" icon set and the favicon are produced from one source file (DEC-72).
- How the skeleton e2e test slows the API and finds the loading sections and their skeletons (AC-TEST-10, DEC-75), and how the shimmer's reduced-motion switch is written so a unit test can see it (AC-UI-19).

## 3. Design references

| Region | File | Crop (x, y, w, h) | Tile | Notes |
|---|---|---|---|---|
| `D-DASH.header` | DASHBOARD.svg | 0, 0, 1920, 96 | `specs/.render/D-DASH.header.png` | Greeting, search, avatar. Same header on the Account page. |
| `D-DASH.nav` | DASHBOARD.svg | 120, 104, 1680, 64 | `specs/.render/D-DASH.nav.png` | Dashboard tab active, filled `color.primary-strong` in the app (DEC-35); repeated Admin tabs and arrows show overflow (DEC-03). |
| `D-DASH.work-queue` | DASHBOARD.svg | 130, 175, 1050, 562 | `specs/.render/D-DASH.work-queue.png` | Tabs and table. |
| `D-DASH.portfolio-goals` | DASHBOARD.svg | 1183, 175, 298, 562 | `specs/.render/D-DASH.portfolio-goals.png` | Four goal indicators. |
| `D-DASH.quick-actions` | DASHBOARD.svg | 1485, 175, 298, 276 | `specs/.render/D-DASH.quick-actions.png` | Four buttons. |
| `D-DASH.market-intelligence` | DASHBOARD.svg | 1488, 452, 298, 285 | `specs/.render/D-DASH.market-intelligence.png` | News items with impact dots. |
| `D-DASH.my-accounts` | DASHBOARD.svg | 130, 765, 1671, 409 | `specs/.render/D-DASH.my-accounts.png` | Toolbar and accounts table. |
| `D-ACCT.nav` | ACCOUNT GENERAL.svg | 120, 104, 1680, 64 | `specs/.render/D-ACCT.nav.png` | Accounts tab active, no overflow. |
| `D-ACCT.account-header` | ACCOUNT GENERAL.svg | 120, 185, 950, 185 | `specs/.render/D-ACCT.account-header.png` | Breadcrumb, logo, name, address, account number, broker, underwriter. |
| `D-ACCT.needs-attention` | ACCOUNT GENERAL.svg | 1070, 202, 725, 164 | `specs/.render/D-ACCT.needs-attention.png` | Warning-bordered panel. |
| `D-ACCT.performance-metrics` | ACCOUNT GENERAL.svg | 120, 385, 1680, 312 | `specs/.render/D-ACCT.performance-metrics.png` | Winnability, Loss Ratio, Premium Growth, Exposure Distribution. |
| `D-ACCT.policy-cards` | ACCOUNT GENERAL.svg | 110, 755, 1690, 240 | `specs/.render/D-ACCT.policy-cards.png` | "Policies" heading and policy cards. |
| `D-ACCT.account-status` | ACCOUNT GENERAL.svg | 130, 1015, 975, 225 | `specs/.render/D-ACCT.account-status.png` | Six-step stepper. |
| `D-ACCT.compliance` | ACCOUNT GENERAL.svg | 1105, 1015, 690, 225 | `specs/.render/D-ACCT.compliance.png` | Checklist and "See history". |
| `D-ACCT.details-nav` | ACCOUNT GENERAL.svg | 135, 1290, 410, 1138 | `specs/.render/D-ACCT.details-nav.png` | "Account Details" heading and its side navigation. |
| `D-ACCT.winnability-summary` | ACCOUNT GENERAL.svg | 555, 1395, 1200, 262 | `specs/.render/D-ACCT.winnability-summary.png` | Title, Overall Score, Historical trend, Position. |
| `D-ACCT.winnability-factors` | ACCOUNT GENERAL.svg | 555, 1660, 1200, 400 | `specs/.render/D-ACCT.winnability-factors.png` | Increasing and Decreasing Winnability. |
| `D-ACCT.recommendations` | ACCOUNT GENERAL.svg | 555, 2070, 1215, 318 | `specs/.render/D-ACCT.recommendations.png` | AI-Powered Recommendations with Apply. |
| `D-ACCT.communication` | ACCOUNT GENERAL.svg | 135, 2440, 1660, 818 | `specs/.render/D-ACCT.communication.png` | Toolbar and message cards. |
| `D-ACCT.policies-table` | ACCOUNT GENERAL.svg | 135, 3270, 1660, 553 | `specs/.render/D-ACCT.policies-table.png` | Toolbar, table and TOTAL row. |

### 3.1 Design tokens

| Token | Value | Source |
|---|---|---|
| `color.page` | `#121622` | rect 0, 0, 1920, 1384 (page background, both designs) |
| `color.glow` | `#5A89D7` | ellipse 187, 932, 1710, 490 at opacity 0.2 (background glow) |
| `color.shade` | `#07090D` | ellipse 187, 522, 1710, 490 (background shade) |
| `color.surface` | `#1E2233` | card fill, rect 137.5, 772.5, 1656, 394 |
| `color.surface-raised` | `#252A3D` | table header path 160, 302, 994, 32; inner cards rect 563, 2077, 1201, 302 |
| `color.surface-sunken` | `#0C0F17` | inactive nav tab rect 294.5, 112.5, 139, 47; inactive Work Queue tab rect 347, 245, 180, 32 |
| `color.row-active` | `#232838` | highlighted row path 171, 931, 1599, 60; search field rect 344, 788, 250, 28 |
| `color.border` | `#313B54` | card stroke, rect 137.5, 772.5, 1656, 394 |
| `color.divider` | `#293245` | row divider path 171, 930, 1599, 2 |
| `color.track` | `#313853` | progress-bar track path 1212, 531, 197, 25 |
| `color.primary` | `#3B82F6` | Quick action button rect 1514, 253, 240, 40 |
| `color.primary-strong` | `#1E40AF` | active nav tab rect 299, 112, 140, 48 (Account); impact dot rect 1521, 640, 16, 16 |
| `color.text` | `#E5E7EB` | greeting path 136.38, 35.01, 681.32, 33.15 |
| `color.text-muted` | `#94A3B8` | column header text path 180.36, 314.18, 70.46, 9 |
| `color.text-subtle` | `#8A8B98` | secondary text path 592.72, 2186.77, 836.64, 42.82 |
| `color.text-tab` | `#C5CAD3` | inactive nav tab label path 344.32, 130.48, 72.06, 11.76 |
| `color.text-on-primary` | `#FFFFFF` | active nav tab label path 188.12, 130.48, 80.7, 11.76 |
| `color.text-on-success` | `#1D2125` | Apply button label path 1608.86, 2186.27, 46.79, 17.55 |
| `color.placeholder` | `#596275` | header search placeholder path 1266.58, 43.25, 52.22, 11.99 |
| `color.success` | `#3BB979` | gauge segment path 1212, 305, 91, 25; Apply button rect 1544, 2164, 177, 58 |
| `color.warning` | `#FDD261` | gauge segment path 1366, 433, 84, 25; Needs Attention stroke rect 1077.5, 209.5, 710, 149 |
| `color.danger` | `#B93B3B` | loss-ratio pill rect 1146, 1063, 52, 24 |
| `color.gauge-danger` | `#CC0101` | gauge segment path 1212, 433, 42, 25 |
| `color.accent-violet` | `#6A3BF6` | Workers Comp icon circle 176, 3599, 24, 24 |
| `radius.card` | 24 | rect rx 23.5 with 1 px stroke, 137.5, 772.5, 1656, 394 |
| `radius.nav-tab` | 24 | rect rx 24, 137, 112, 149, 48 |
| `radius.inner-card` | 30 | rect rx 30, 563, 1494, 359, 151 |
| `radius.button` | 20 | Quick action rect rx 20, 1514, 253, 240, 40 |
| `radius.button-large` | 29 | Apply rect rx 29, 1544, 2164, 177, 58 |
| `radius.wq-tab` | 16 | Work Queue tab rect rx 16, 160, 245, 179, 32 |
| `radius.toolbar` | 14 | toolbar button rect rx 13.5 with 1 px stroke, 608.5, 788.5, 99, 27; search rect rx 14, 344, 788, 250, 28 |
| `radius.pill` | 12 | loss-ratio pill rect rx 12, 1146, 883, 52, 24; triage pill rx 11.5 with 1 px stroke |
| `radius.side-nav` | 12 | Account Details nav rect rx 12, 165, 1401, 346, 301 |
| `layout.content-width` | 1657 | card rect 137.5, 772.5, 1656, 394 with 1 px stroke (outer 137 → 1794) |
| `layout.content-x` | 137 | outer left edge of the same card |
| `layout.nav-tab-height` | 48 | rect 137, 112, 149, 48 |
| `font.family` | `Manrope` | glyphs are outlined in both designs, so the family isn't in the SVG; DEC-32 |

## 4. Domain terms

- **Account**: an insured client organisation an underwriter manages (Maritime Logistics Corp).
- **Policy**: one insurance contract of an account for one **Line** (Marine Cargo, policy number 17030212).
- **Line** (line of business, `lob`): the kind of cover: Marine Cargo, General Liability, Workers Comp, Property, Umbrella, D&O Liability, Cyber Liability, Medical Malpractice, Environmental Liability, Product Liability.
- **Work queue item**: a task for an underwriter about a client account (an Underwriter Referral for NAMEX Tech Solutions).
- **Open task**: a work queue item assigned to the current user whose status isn't Completed. The greeting counts these.
- **Premium**: the renewal premium of a policy or an account, in US dollars. **Rated premium** is the account's technically rated premium; **expiring premium** is what the policy cost in the term now ending.
- **Tech** (expiring tech, renewal tech, renewal to tech): the technical (model) price of a policy for that term.
- **Rate change**: (premium − expiring premium) ÷ expiring premium, as a percentage (3.3%).
- **Loss ratio**: incurred losses ÷ premium, as a percentage (22%).
- **Appetite**: how willing the carrier is to write the account: High, Medium or Cautious.
- **Triage score**: a number ranking an account's priority (180).
- **Winnability**: how likely the underwriter is to win or keep the account; a **score** (82%) and a **level** (Very Strong, Strong, Medium, Weak).
- **Winnability factor**: one driver that raises or lowers winnability, with its impact in percent (Brokers relationship +28%).
- **Stage**: where the account is in the cycle Submitted → Review → Quote → Bind → Issue → Renew.
- **Attention item**: a pending check on the account shown in Needs Attention (Marine Survey Required).
- **Recommendation**: a suggested action on the account that the underwriter can Apply.
- **Message**: a communication about the account from a broker or colleague, with attachments and replies.
- **Role**: the mock user role, `underwriter` (may add and edit policies, and add, edit and delete accounts) or `viewer` (read-only).
- **Section**: a block of a page with its own title or slot in the design, and its own folder in the code (My accounts on the Dashboard, Communication on the Account page).
- **Account options**: the values the account form's open-ended selects offer (segments, lines, brokers, underwriters, stages), served by the Mock API.
- **Card**: a bordered surface that holds one section or one block of a section (the Work Queue card, the Exposure Distribution card). The layout checks measure text and icons against the card's border.
- **Badge**: a round or square shape that holds one icon (the 24 px line-of-business circle in the Policies table).
- **Content column**: the strip, at most 1920 px wide and centred in the window, that holds the header's content, the navigation bar's content and the page content.
- **Section box**: the area a section paints on the page: its own box together with every visible descendant's box, so a card that spills past its section's slot counts (DEC-63).
- **Offline**: the browser reports no network (`navigator.onLine` is false); the app is online again when it fires `online` (DEC-67).
- **App frame**: the files the app needs to start without the network: `index.html`, the JS and CSS bundles (lazy chunks included), fonts, icons, images, translations and the manifest.
- **Skeleton**: the placeholder a data block shows while its data loads: a card of the block's final height holding rounded blocks that sketch the block's layout (DEC-73).
- **Loading section**: a section, or a block inside one, that fetches its own data after its page shows, and so shows a skeleton until the data arrives (DEC-75).
- **Page transition**: the animation that runs when navigation changes which page is shown (Dashboard, Account page, a Coming soon page). Query-param changes and routed dialogs don't change the page.

## 5. Requirements and acceptance criteria

Tests name the ACs they cover (`AC-DASH-04: switching tabs filters rows`), and each PR lists the ACs it implements (`Implements: AC-DASH-04`).

### 5.1 App shell (`SHELL`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-SHELL-01 | The header shall read "Hi <name>, welcome! You have <N> open tasks.", with the name from `GET /session` and N the number of open tasks (Domain terms). | unit, visual | PDF §1; D-DASH.header |
| AC-SHELL-02 | Pressing Enter in the header search field shall navigate to `/dashboard` with query param `q` set to the trimmed term, which searches My accounts. | e2e | D-DASH.header; DEC-07 |
| AC-SHELL-03 | The avatar button shall show the session's initials, have an accessible name containing them ("AR, account menu"), and open a menu to switch the role between Underwriter and Viewer; the role persists in `localStorage` and defaults to `underwriter`. | unit, e2e | PDF §A Routing (guard); D-DASH.header; DEC-08 |
| AC-SHELL-04 | The navigation bar shall show links with icons for Dashboard, Accounts, Brokers, Submissions, Organizations, Goals & Rules and Admin, and mark the current one with `aria-current="page"` and the active fill `color.primary-strong` (DEC-35): Dashboard on `/dashboard`, Accounts on `/accounts/:id`. | e2e, visual | PDF §1 Navigation bar; D-DASH.nav; D-ACCT.nav; DEC-03 |
| AC-SHELL-05 | The Accounts tab and the breadcrumb's "Accounts" shall navigate to `/dashboard` and scroll My accounts into view. | e2e | DEC-06 |
| AC-SHELL-06 | Brokers, Submissions, Organizations, Goals & Rules and Admin shall route to `/brokers`, `/submissions`, `/organizations`, `/goals-rules` and `/admin`, each showing a shared "Coming soon" page that names the section, with its tab active. | e2e | D-DASH.nav; DEC-05 |
| AC-SHELL-07 | When the tab row overflows its container, "Scroll tabs left" and "Scroll tabs right" arrow buttons shall appear and scroll it; without overflow they shall be hidden. | e2e | D-DASH.nav; D-ACCT.nav; DEC-03 |
| AC-SHELL-08 | `''` shall redirect to `/dashboard`, and an unknown path shall redirect to `/dashboard`. | unit | PDF §A Routing |

### 5.2 Dashboard (`DASH`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-DASH-01 | Work Queue shall show three tabs, "Assigned to me (N)", "Pending Review (N)" and "Referrals (N)", with counts computed from `GET /workQueue` as DEC-14 defines them. | unit, visual | PDF §1 Work Queue; D-DASH.work-queue; DEC-14 |
| AC-DASH-02 | Selecting a Work Queue tab shall show only its rows and mark it selected; the tab shall be in query param `wq` (`assigned`, `pending`, `referrals`; default `assigned`) and restored on reload. | unit, e2e | PDF §1 Work Queue; PDF §A Query params |
| AC-DASH-03 | Each Work Queue row shall show the originator's initials avatar and name, the client name with its line below, the type, the status with a dot (New `color.primary`, Pending Review `color.warning`, Completed `color.success`), the created date as `MM/DD/YYYY`, and an actions button. | unit, visual | D-DASH.work-queue; DEC-17 |
| AC-DASH-04 | A Work Queue row's actions button, named "Actions for <client>", shall open a menu whose "Open account" item navigates to `/accounts/<accountId>`. | e2e | D-DASH.work-queue; DEC-20 |
| AC-DASH-05 | Work Queue rows shall scroll inside the card's fixed height under a sticky column header. | e2e, visual | PDF §E Tables; D-DASH.work-queue |
| AC-DASH-06 | Portfolio goals shall show, from `GET /portfolioGoals`: the loss-ratio bar with its target marker ("TG:55%"), the actual value and the delta from target ("-6.8% (GOOD)", GOOD when at or below target, otherwise "(OVER)"); the renewal-retention bar with its target band ("TG:85-90%"), the value and "ON TARGET", "BELOW TARGET" or "ABOVE TARGET"; and new-business and annual-GWP progress bars with actual, target and the percentage `round(actual ÷ target × 100)`. | unit, visual | PDF §1 Portfolio Goals; D-DASH.portfolio-goals |
| AC-DASH-07 | Each Portfolio goals indicator shall be a `role="meter"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and an accessible name. | unit | PDF §E; D-DASH.portfolio-goals |
| AC-DASH-08 | Quick actions shall show the buttons New Submission, Quote Builder, Risk Models and Documents Upload; each shall show the info toast "Not available in this demo". | e2e, visual | PDF §1 Quick Actions; D-DASH.quick-actions; DEC-05 |
| AC-DASH-09 | Market intelligence shall list the three newest news items (`GET /news?_sort=publishedAt&_order=desc&_limit=3`), each title with a dot coloured by impact: high `color.danger`, medium `color.warning`, low `color.primary-strong`. | unit, visual | PDF §1 Market Intelligence; D-DASH.market-intelligence; DEC-16 |
| AC-DASH-10 | My accounts shall show `GET /accounts` 10 rows per page, with the columns Account name/type, Line, Broker, Renewal date, Premium, Rated premium, Loss ratio, Appetite, Status, Triage, Winnability and an actions button. | unit, visual | PDF §1 My Accounts; D-DASH.my-accounts |
| AC-DASH-11 | My accounts cells shall format as DEC-12 and DEC-13 state: name with segment below; compact currency (`$2.3M`, `$875K`) with Premium in `color.primary`; loss-ratio pill coloured by DEC-12; appetite as an upper-case chip; status dot (Active `color.success`, Under review `color.primary-strong`); triage in an outlined pill; winnability as an outlined chip with four dots and the level name (DEC-15). | unit, visual | PDF §1 "triage, statuses, and colors"; D-DASH.my-accounts |
| AC-DASH-12 | Typing in the My accounts search field shall refetch with `q`, debounced 300 ms, rendering only the latest response. | unit, e2e | PDF §B switchMap; note §8 debouncing; D-DASH.my-accounts |
| AC-DASH-13 | The Filter button shall open a panel with Status (All, Active, Under review) and Appetite (All, High, Medium, Cautious) selects; a choice shall refetch with `status=` and `appetite=`. | e2e | PDF §1 "filters"; D-DASH.my-accounts; DEC-18 |
| AC-DASH-14 | The Sort button shall open a menu of Account name, Renewal date, Premium, Loss ratio and Triage, each ascending or descending; a choice shall refetch with `_sort` and `_order`, and the sorted column header shall carry `aria-sort`. | unit, e2e | PDF Acceptance "sorting"; D-DASH.my-accounts; DEC-18 |
| AC-DASH-15 | The Group button shall offer None, Status and Appetite; with a grouping, the page's rows shall appear under group header rows showing the group's label and row count. | unit | D-DASH.my-accounts; DEC-18 |
| AC-DASH-16 | Below the My accounts table a paginator shall show "Page X of Y" (Y from `X-Total-Count`) with Previous and Next buttons, disabled at the first and last page. | unit, e2e | PDF §A "pagination"; DEC-19 |
| AC-DASH-17 | The My accounts state shall live in query params `q`, `status`, `appetite`, `sort`, `order`, `group` and `page`, be restored from them on reload, and any filter, search or sort change shall reset `page` to 1. | e2e | PDF §A Query params |
| AC-DASH-18 | An account's name shall link to `/accounts/:id`; its actions menu shall offer "Open account"; a hovered or focused row shall have the background `color.row-active`. | e2e, token | PDF §E "highlight active rows"; D-DASH.my-accounts; DEC-20 |
| ~~AC-DASH-19~~ | ~~The My accounts "+ New" button shall show the info toast "Not available in this demo".~~ superseded by AC-MANAGE-01 | e2e | D-DASH.my-accounts; DEC-05 |
| AC-DASH-20 | When no account matches, My accounts shall show "No accounts match your filters" with a "Clear filters" button that resets search, filters and page. | unit | PDF §B empty states |
| AC-DASH-21 | At 1920 px wide the Dashboard shall match D-DASH.header, D-DASH.nav, D-DASH.work-queue, D-DASH.portfolio-goals, D-DASH.quick-actions, D-DASH.market-intelligence and D-DASH.my-accounts. | visual | PDF Acceptance "match the screenshots" |

### 5.3 Account page (`ACCT`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-ACCT-01 | A resolver shall load `GET /accounts/:id` before `/accounts/:id` activates; on 404 the app shall navigate to `/dashboard` and show the error toast "Account not found". | unit, e2e | PDF §A Route Resolver |
| AC-ACCT-02 | The breadcrumb shall read "Dashboard // Accounts // <account name>", the first two as links (Accounts as AC-SHELL-05) and the last with `aria-current="page"`. | e2e, visual | D-ACCT.account-header |
| AC-ACCT-03 | The account header shall show the logo (or the name's initials when `logoUrl` is null), the account name as the page's `h1`, the two address lines, the Existing account number, the Broker and the Underwriter. | unit, visual | PDF §2 Header; D-ACCT.account-header |
| AC-ACCT-04 | Needs Attention shall list `GET /attentionItems?accountId=` items, each with title, detail line and link; the links show the info toast "Not available in this demo". | unit, visual | D-ACCT.needs-attention; DEC-05 |
| AC-ACCT-05 | The Winnability metric card shall show the account's level with its dots; its "See all factors" link shall scroll to and focus the Winnability panel. | unit, e2e | PDF §2 Performance Metrics; D-ACCT.performance-metrics; DEC-05 |
| AC-ACCT-06 | The Loss Ratio card shall show "<lossRatio>%" and "vs <target>% target"; the Premium Growth card shall show "<growth>%", "YoY increase" and "<written> vs <target> Target" in compact currency; their "View history" and "View trend" links show the info toast. | unit, visual | D-ACCT.performance-metrics; DEC-05 |
| AC-ACCT-07 | Exposure Distribution shall chart the three lines with the largest share of the account's total policy premium, computed in the client from `GET /policies?accountId=`, each labelled "<Line>: <share>%" with at most one decimal (71.4%, 20%). | unit, visual | PDF §F Charts; D-ACCT.performance-metrics; DEC-22 |
| AC-ACCT-08 | Policies shall show one card per policy of the account, with the line's icon and name, "Premium: <amount>" and "Eff.Date: <M/D/YYYY>" ("---" when there's no effective date); the row of cards scrolls horizontally when it overflows. | unit, visual | PDF §2 Policies; D-ACCT.policy-cards; DEC-13 |
| AC-ACCT-09 | Account Status shall show the steps Submitted, Review, Quote, Bind, Issue and Renew; the steps up to and including the account's `stage` shall show a check in `color.success`, later steps a dashed circle, and the step after `stage` shall carry `aria-current="step"`. | unit, visual | PDF §2 Account Status & Compliance; D-ACCT.account-status; DEC-23 |
| AC-ACCT-10 | Compliance & Documentation shall list the account's `compliance` items, done items with a `color.success` check and others with a dashed circle; "See history" shows the info toast. | unit, visual | PDF §2 Account Status & Compliance; D-ACCT.compliance |
| AC-ACCT-11 | Account Details shall show a side navigation: DECISION SUPPORT (4) expanded with Winnability (selected), Exposure Review & Suggested Coverage, Portfolio Strategy Alignment and Broker Analytics; then RISK ASSESSMENT (6) and DOCUMENTS AND COMPLIANCE (2). Every item but Winnability shows the info toast. | e2e, visual | D-ACCT.details-nav; DEC-21 |
| AC-ACCT-12 | The Winnability panel shall show the Overall Score ("82%" and the level chip), a Historical trend line chart with one point per month (the mean of that month's `GET /winnabilityScores?accountId=` scores, the current month labelled "Now"), and Position bars for your score, market average and top competitor. | unit, visual | PDF §2 Winnability (graphs); PDF §F; D-ACCT.winnability-summary |
| AC-ACCT-13 | Increasing and Decreasing Winnability shall list the factors from `GET /winnability/:accountId`, numbered, each with a bar whose length is proportional to its impact and a signed label ("+28%", "-24%"). | unit, visual | PDF §2 Winnability; D-ACCT.winnability-factors |
| AC-ACCT-14 | AI-Powered Recommendations shall list `GET /recommendations?accountId=` with title, detail and an Apply button; Apply shall at once show the item as "Applied" (button disabled), send `PATCH /recommendations/:id`, and on failure revert it and show an error toast. | unit | PDF §2 Winnability (recommendations); PDF §D optimistic update; D-ACCT.recommendations |
| AC-ACCT-15 | Communication shall list `GET /messages?accountId=&_sort=sentAt&_order=desc` as cards with a "NEW" or "Responded" tag, subject, "<sender> // <date>", body, an "N attachments" chip when there are attachments, and a Reply button; new messages have a 2 px `color.primary-strong` border (`color.primary` when hovered or focused) and show up to four body lines, others one line with an ellipsis. | unit, visual | PDF §2 Communication; D-ACCT.communication; DEC-24 |
| AC-ACCT-16 | The Communication search shall filter with `q` (debounced 300 ms), Filter shall offer status All, New or Responded, and Group shall offer None or Status. | unit, e2e | D-ACCT.communication; DEC-18 |
| AC-ACCT-17 | The attachments chip shall toggle a list of the attachment file names, with `aria-expanded`. | unit | PDF §2 Communication (attachments); DEC-24 |
| AC-ACCT-18 | Reply shall open an inline reply form under the message (message text required, at most 2000 characters); Send shall `POST /messages/:id/replies` and `PATCH` the message to `responded`, showing the reply and the "Responded" tag at once and reverting both with an error toast on failure; Send is disabled while the form is invalid or sending. | unit, e2e | PDF §2 Communication (replies); PDF §D; DEC-24 |
| AC-ACCT-19 | The Policies table shall show the columns Line (icon, name, policy number), Eff. date and Exp. date (each "Pending" when empty), Status, Expiring tech, Expiring premium, Renewal to tech, Renewal tech, Renewal premium, Rate change, Loss ratio and actions, with a sticky header. | unit, visual | PDF §2 Policies Table; PDF §E Tables; D-ACCT.policies-table |
| AC-ACCT-20 | Rate change shall be computed in the client with one decimal, "N/A" when expiring premium is 0, and in `color.danger` when 5% or more; loss ratio shows "N/A" when null, else a pill coloured by DEC-12. | unit | D-ACCT.policies-table; DEC-12; DEC-13 |
| AC-ACCT-21 | The "TOTAL (N)" row shall show the sums of the money columns, the total rate change over policies with an expiring premium, and the premium-weighted loss ratio, all as computed signals that follow optimistic changes. | unit | PDF §C derived state; D-ACCT.policies-table; DEC-13 |
| AC-ACCT-22 | The Policies toolbar search shall filter with `q` (debounced 300 ms), Filter shall offer status All, Active or Pending, and Group shall offer None, Status or Line. | unit | D-ACCT.policies-table; DEC-18 |
| AC-ACCT-23 | At 1920 px wide the Account page shall match D-ACCT.nav, D-ACCT.account-header, D-ACCT.needs-attention, D-ACCT.performance-metrics, D-ACCT.policy-cards, D-ACCT.account-status, D-ACCT.compliance, D-ACCT.details-nav, D-ACCT.winnability-summary, D-ACCT.winnability-factors, D-ACCT.recommendations, D-ACCT.communication and D-ACCT.policies-table. | visual | PDF Acceptance "match the screenshots" |
| AC-ACCT-24 | In Exposure Distribution each bar's track shall take the width left beside its label (at least 80 px) instead of a fixed width, each label shall stay on one line and end with an ellipsis when it can't fit, the chart's text alternative shall hold the full labels (AC-CHART-02), and the card's height shall fit its content; no label or bar shall extend past the card's border at 768, 1280 or 1920 px. | unit, e2e, visual | notes.md layout defects, Exposure Distribution; D-ACCT.performance-metrics; DEC-53 |

### 5.4 Policy form (`POL`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-POL-01 | An underwriter shall see a "+ New" button on the Policies toolbar and an "Edit" item in each row's actions menu; a viewer shall see neither. | unit, e2e | PDF §D; DEC-09; DEC-10 |
| AC-POL-02 | `/accounts/:id/policies/new` and `/accounts/:id/policies/:policyId/edit` shall open the policy form in a CDK dialog over the Account page, labelled by its title ("New policy", "Edit policy"), with focus trapped inside and restored on close; Cancel, Escape and the backdrop close it and return to `/accounts/:id`. | e2e | PDF §D; PDF §E; DEC-10 |
| AC-POL-03 | A `CanActivate` guard on both form routes shall let an underwriter in and send a viewer to `/accounts/:id` with the toast "Only underwriters can edit policies". | unit, e2e | PDF §A Guard; DEC-09 |
| AC-POL-04 | The form shall be a Reactive Form with these sync validators: policy number required and matching `^[A-Z0-9-]{4,20}$`; line required; status required (Active or Pending); renewal premium required and ≥ 0; expiring premium, expiring tech, renewal to tech and renewal tech optional and ≥ 0; loss ratio optional, 0 to 100; effective and expiration dates optional, with expiration after effective (group validator). | unit | PDF §D Sync validators; DEC-11 |
| AC-POL-05 | The policy number shall have an async validator calling `GET /policies/check-unique?policyNo=&excludeId=` after a 300 ms debounce, showing "Checking…" while pending and "This policy number is already in use" when not unique. | unit | PDF §D async validator; PDF Mock API |
| AC-POL-06 | Each invalid field, once touched or after a submit attempt, shall show an inline message linked by `aria-describedby`, with `aria-invalid="true"` on the control. | unit | PDF §D inline messages; note §7 |
| AC-POL-07 | Save shall be disabled while the form is invalid or pending; on Save the table and its totals shall show the change at once, Save shows a loading state until the response, the dialog closes on success, and on failure the table reverts, the dialog stays open and an error message shows. | unit, e2e | PDF §D submit-loading, optimistic update + rollback |
| AC-POL-08 | Create shall `POST /policies`; edit shall `PUT /policies/:id` with `If-Match` set to the policy's `version`; a 412 response rolls back with the toast "This policy was changed elsewhere. Reload to see the latest.", and a 409 rolls back with the policy number marked "This policy number is already in use". | unit | note §4 concurrency; DEC-33 |
| AC-POL-09 | Every custom form control (the select used in the policy form and the filter panels included) shall implement `ControlValueAccessor` (`writeValue`, `registerOnChange`, `registerOnTouched`, `setDisabledState`), register through `NG_VALUE_ACCESSOR`, and work in both Reactive and template-driven forms. | unit | note §5 ControlValueAccessor |

### 5.5 Data layer (`DATA`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-DATA-01 | Every record the app shows shall come from the Mock API over HTTP; no component, service or store shall hold hard-coded data arrays (navigation and menu configuration excepted). | review | PDF §B "no hardcoded arrays"; DEC-02 |
| AC-DATA-02 | One OpenAPI file, `openapi.yaml`, shall describe every endpoint and schema of the Data contract, and the app's HTTP services and DTO models shall be generated from it by `ng-openapi` into `src/app/api/generated/`, with no hand-written HTTP client or DTO interface. | review | note §4 OpenAPI, ng-openapi |
| AC-DATA-03 | Files under `src/app/api/generated/` shall never be edited by hand: an npm script `generate:api` regenerates them, and CI fails when regenerating changes them. | ci | note §4 Generated output |
| AC-DATA-04 | An interceptor shall add `Authorization: Bearer mock-token-<role>` to every `/api` request. | unit | PDF §B Interceptor |
| AC-DATA-05 | A central error interceptor shall turn a failed request (after retries) into one error toast: status 0 "Can't reach the server. Check your connection."; 404 "We couldn't find that."; 409 and 412 "This item was changed elsewhere. Reload to see the latest."; 5xx "Something went wrong. Try again."; others "The request failed." Requests that handle their own errors (AC-ACCT-01, AC-POL-08) opt out. | unit | PDF §B centralized error handling |
| AC-DATA-06 | An interceptor shall send `X-Correlation-ID`, a `crypto.randomUUID()` per logical request, the same on every retry of it. | unit | note §4 Correlation ID |
| AC-DATA-07 | Every `PUT`, `PATCH` and `DELETE` shall send `If-Match` with the resource's current `version`. | unit | note §4 Concurrency ID |
| AC-DATA-08 | A retry interceptor shall retry at most 3 times, only on status 0, 408, 429 or ≥ 500, never a `POST`, waiting `min(maxDelay, baseDelay × 2^attempt) × Math.random()` between tries; 400, 401, 403, 404, 409 and 412 are never retried. | unit | note §4 Retry |
| AC-DATA-09 | Session, news, portfolio goals and work queue data shall be fetched once and shared through `shareReplay`, so concurrent and later readers don't refetch. | unit | PDF §B shareReplay |
| AC-DATA-10 | Every query driven by user input (search, filter, sort, page, tab) shall go through `switchMap`, cancelling the previous request. | unit | PDF §B "last request wins" |
| AC-DATA-11 | Each data block shall show a skeleton of its final size while loading, an error state with a Retry button on failure, and an empty state when there's nothing to show. | unit, e2e | PDF §B Error, loading, empty |
| AC-DATA-12 | Component subscriptions shall end with `takeUntilDestroyed()` or be replaced by `toSignal`/`rxResource`; no subscription outlives its component. | review | PDF §B takeUntilDestroyed |

### 5.6 State (`STATE`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-STATE-01 | UI state (tabs, search, filters, sort, grouping, page, open panels) shall be held in signals in stores scoped to their feature, provided on the feature's route or component, not `providedIn: 'root'`. | unit, review | PDF §C Signals, scoped state |
| AC-STATE-02 | Derived values (open tasks, tab counts, goal percentages, totals, rate changes, exposure shares, monthly trend) shall be `computed()` signals or pure pipes, never written by hand. | unit, review | PDF §C derived state; DEC-02 |

### 5.7 Architecture (`ARCH`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-ARCH-01 | All components, directives and pipes shall be standalone with no `NgModule`, and templates shall use `@if`, `@for` and `@switch`, never `*ngIf`, `*ngFor` or `ngSwitch`. | lint, review | PDF §A |
| ~~AC-ARCH-02~~ | ~~Code shall live in `src/app/core/` (app-wide services, interceptors, shell), `src/app/shared/` (reusable UI) and `src/app/features/<feature>/` (`dashboard`, `account`, `coming-soon`), each feature holding its own components, services, models and state.~~ superseded by AC-ARCH-08 | review | PDF §A folder structure; note §3 |
| ~~AC-ARCH-03~~ | ~~Every component shall sit in its own folder as `components/<name>/<name>.component.ts` with its template and spec beside it.~~ superseded by AC-ARCH-12 | review | note §3 Component Encapsulation; DEC-27 |
| ~~AC-ARCH-04~~ | ~~`interface` and `type` declarations shall live only in `models/<domain>.model.ts` or `types/<domain>.types.ts` files, never in `.component.ts` or `.service.ts` files.~~ superseded by AC-CODE-05 | lint, review | note §3 Dedicated Models; DEC-59 |
| AC-ARCH-05 | SVG icons shall be files in `public/assets/icons/`, referenced from templates, not inline SVG markup. | review | note §3 SVG Assets |
| AC-ARCH-06 | `/dashboard`, `/accounts/:id` and the Coming soon routes shall be lazy-loaded with `loadComponent` or `loadChildren`. | unit, review | PDF §A lazy routes; note §8 |
| AC-ARCH-07 | The app shall use zoneless change detection, and every component shall use `ChangeDetectionStrategy.OnPush`. | lint, review | note §8 Zoneless |
| AC-ARCH-08 | Code shall live in `src/app/core/`, `src/app/shared/` and `src/app/features/<feature>/` (`dashboard`, `account`, `coming-soon`); each feature folder shall hold `<feature>.routes.ts`, `page/<feature>-page.component.ts` and one folder per page section (Dashboard: `portfolio-goals`, `work-queue`, `my-accounts`, `quick-actions`, `market-intelligence`; Account page: `account-header`, `needs-attention`, `account-status`, `compliance`, `account-details`, `performance-metrics`, `policy-cards`, `communication`, `policies-table`), plus `models/`, `state/` and `data/` only for what two or more of its sections use. | review | PDF §A folder structure; notes.md code organisation §1; DEC-39 |
| AC-ARCH-09 | A page component shall only lay out its sections and hold no data logic (no store, HTTP call or derived data). | review | notes.md code organisation §2 rule 1 |
| AC-ARCH-10 | A section shall hold, inside its own folder, everything only it uses (child components, `models/<section>.model.ts`, `state/<section>.store.ts`, constants and helpers); what two or more sections of one feature use shall live in the feature's `models/`, `state/` or `data/` (resolvers, guards, validators, fixtures), and what two or more features use in `shared/` (UI, pipes, models) or `core/` (app-wide services and stores). | review | notes.md code organisation §2 rules 2–3 |
| AC-ARCH-11 | No section shall import from another section's folder. | review | notes.md code organisation §2 rule 4 |
| AC-ARCH-12 | Every component shall sit in its own folder named after it, with its template and spec beside it: a section's main component at the root of the section folder (`my-accounts/my-accounts.component.ts`), the page component in `page/`, and every other component in `components/<name>/` inside the folder of whatever uses it. | review | notes.md code organisation §1, §2 rule 5; DEC-27 |
| ~~AC-ARCH-13~~ | ~~A `.component.ts` file shall hold only its component; its constants shall be in `<name>.constants.ts` and its helper functions in `<name>.utils.ts` beside it.~~ superseded by AC-CODE-05 | review | notes.md code organisation §2 rule 6; DEC-59 |
| AC-ARCH-14 | `src/app/core/` shall hold only app-wide code created once (`auth/`, `http/<interceptor>/`, `data/`, and `shell/` with its own `components/<name>/`) and no reusable UI; reusable UI, the block states component (`data-state`) included, shall live in `shared/components/<name>/`, with pipes in `shared/pipes/<name>/` and shared types in `shared/models/`. | review | notes.md code organisation §1, §2 rule 7 |
| AC-ARCH-15 | `tsconfig.json` `paths` shall define `@core/*` → `src/app/core/*`, `@shared/*` → `src/app/shared/*`, `@features/*` → `src/app/features/*`, `@api/*` → `src/app/api/generated/*`, `@testing/*` → `src/testing/*` (and `@env/*` → `src/environments/*` if that folder exists), and the build, the unit tests and the e2e tests shall resolve them. | ci, review | notes.md code organisation §3 rule 1 |
| AC-ARCH-16 | An import from another top-level area (`core`, `shared`, `features`, `api`) or another feature shall use that area's alias, never `../`; a relative import is allowed only inside one section or from a section to its own feature's `models/`, `state/` or `data/`, and climbs at most two levels. | lint, review | notes.md code organisation §3 rules 2–3; DEC-48 |
| AC-ARCH-17 | `npm run lint` shall fail on any import path that climbs three or more levels (`../../../`). | lint | notes.md code organisation §3 rule 4 |

### 5.8 Styling and motion (`UI`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-UI-01 | Layout, spacing and styling shall use Tailwind CSS utilities, with the Tailwind theme mapped to the token custom properties; component CSS appears only for animations or pseudo-elements. | review | note §1 Tailwind |
| AC-UI-02 | Overlays, menus, dialogs, focus traps and keyboard navigation shall use `@angular/cdk` styled with Tailwind; Angular Material components shall not be used. | review | note §1 CDK & Material; PDF §E; DEC-26 |
| AC-UI-03 | Every scrollable container shall use theme scrollbars (`scrollbar-color` and `::-webkit-scrollbar` from tokens), and no page shall scroll horizontally at 1920, 1280, 1024 or 768 px wide. | e2e, review | note §1 Custom Scrollbars |
| AC-UI-04 | Every select and dropdown shall be a custom control styled with tokens (surface, border, focus ring, option list), never an OS-default `<select>` look. | visual, review | note §1 Select & Dropdown |
| AC-UI-05 | From 768 to 1279 px wide the Dashboard's top cards shall stack (Work Queue full width, then Portfolio goals, Quick actions and Market intelligence side by side), the Account page's card rows shall wrap, and wide tables shall scroll horizontally inside their card. | e2e | PDF §E Responsive; DEC-28 |
| AC-UI-06 | Visual state changes (route changes, `@if`/`@switch` content, menus, dialogs, tab switches, hover and focus) shall transition in 150–300 ms with `cubic-bezier(0.22, 1, 0.36, 1)`, animating only `transform` and `opacity`. | review | note §2 Soft State Transitions; note §2 GPU-Composited |
| AC-UI-07 | Validation messages shall slide down and fade in on enter and fade and collapse on leave, using `animate.enter` and `animate.leave`. | unit, review | note §2 Form Validation Errors; DEC-29 |
| AC-UI-08 | Toasts shall slide and fade in, auto-dismiss after 5 s or close by button, fade out before removal, and let the remaining toasts move smoothly into place. | e2e, review | note §2 Toast Notifications |
| AC-UI-09 | With `prefers-reduced-motion: reduce` the app shall run no transitions or animations. | e2e | note §2 Reduced Motion |
| AC-UI-10 | Text shall use the font family `font.family` (Manrope). | token | D-DASH.header; DEC-32 |
| AC-UI-11 | Every icon inside a round or square badge shall be centred in it horizontally and vertically, its centre within 1 px of the badge's centre, at every size the badge is used (the Policies table's line icons included). | e2e, visual | notes.md layout defects, Policies table; D-ACCT.policies-table; DEC-61 |
| AC-UI-12 | Above 1920 px wide, the header's content, the navigation bar's content and the page content shall sit in one content column at most 1920 px wide, centred in the window, while the header's background and divider span the full width; at 2560 px the content's left and right margins shall be equal; at 1920 px and below the layout shall not change. | e2e | notes.md wide screens; D-DASH.header; D-DASH.nav; DEC-60 |
| AC-UI-13 | The router shall be provided with view transitions (`withViewTransitions()`), and a page transition shall fade the outgoing and incoming page content with a short upward slide, animating only `opacity` and `transform`, in 150–300 ms with `cubic-bezier(0.22, 1, 0.36, 1)`. | unit, review | notes.md route transitions; AC-UI-06 |
| AC-UI-14 | The header and navigation bar shall not animate during a page transition; opening or closing a routed dialog (policy form, account form) and query-param-only navigation shall not run the page transition, and routed dialogs keep their own dialog animation. | e2e, review | notes.md route transitions; DEC-58 |
| AC-UI-15 | With `prefers-reduced-motion: reduce` the page transition shall be skipped and pages switch at once, and in a browser without View Transitions pages shall switch with no error; navigating Dashboard → Account page → Dashboard shall work with reduced motion on and off. | e2e | notes.md route transitions; AC-UI-09 |
| AC-UI-16 | On `/dashboard` and `/accounts/:id` every section shall be as tall as its content and no section's box shall overlap another's: a section that grows pushes the sections below it down, at every width from 768 to 2560 px (768×1024, 820×1180, 1024×1366, 1180×820 and 1366×1024 included), with long text and with more rows than the seed has. | e2e | notes.md section overlap; DEC-62; DEC-63 |
| AC-UI-17 | The height of a section's Design Region crop (Account Details 1138 px, Communication 818 px, Policies table 553 px, and so on for every section) shall be only the section's minimum height, never a fixed height; at 1920 px with the seed data the pages still match the designs (AC-DASH-21, AC-ACCT-23). | e2e, visual, review | notes.md section overlap; DEC-62 |
| AC-UI-18 | While a data block loads, the shared skeleton shall show a card shaped like the one it replaces (`color.surface` fill, 1 px `color.border` stroke, `radius.card`) that holds rounded blocks in `color.border`: a heading bar, then rows for tables and lists or text lines for other blocks, never one solid block; its colours come only from the design tokens. | unit, visual, review | notes.md loading skeletons, "Clearly a placeholder"; DEC-73; DEC-77 |
| AC-UI-19 | The skeleton shall show a shimmer: a soft highlight band that moves across it from left to right, about once every 1.5 s, looping, animating only `transform` and `opacity`; with `prefers-reduced-motion: reduce` the shimmer shall not run and the skeleton stays still with its blocks visible. | unit, e2e | notes.md loading skeletons, "Visible motion"; AC-UI-09; DEC-74 |
| AC-UI-20 | The skeleton shall keep the block's final height, `role="status"`, `aria-busy="true"` and its translated label, with its inner blocks hidden from assistive technology; the error and empty states of the data block shall not change. | unit | notes.md loading skeletons, "Nothing else changes"; AC-DATA-11; AC-A11Y-08 |
| AC-UI-21 | One shared skeleton, in `shared/components/data-state/`, shall serve every loading section of the Dashboard and the Account page (DEC-75) and the Account page's `@defer` placeholders (AC-PERF-06), its layout chosen by an input and never by a separate component per section. | unit, review | notes.md loading skeletons, "One shared skeleton"; DEC-75; DEC-76; DEC-77 |

### 5.9 Internationalisation (`I18N`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-I18N-01 | Every user-facing string, including placeholders, `aria-label`, `title` and error and toast text, shall come from `@ngx-translate/core` via `TranslatePipe` or `TranslateService`, never a raw string in a template or TypeScript file. | lint, review | note §6 ngx-translate Enforcement |
| AC-I18N-02 | Translations shall be set up with `provideTranslateService`, English default, in `public/assets/i18n/en.json` with feature-namespaced keys (`dashboard.workQueue.title`). | unit, review | note §6 Translation Usage & Keys; DEC-25 |

### 5.10 Accessibility (`A11Y`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-A11Y-01 | Each page shall have `header`, `nav` and `main` landmarks and exactly one `h1` (the greeting on the Dashboard, the account name on the Account page, the section name on Coming soon), with section titles as `h2` and card titles as `h3`. | e2e | note §7 Semantic HTML |
| AC-A11Y-02 | Every interactive element shall be reachable by Tab in visual order and show a visible focus ring. | e2e | PDF §E Keyboard navigation |
| AC-A11Y-03 | Icon-only buttons shall have a translated `aria-label`, and decorative SVG icons `aria-hidden="true"` and `focusable="false"`. | unit, e2e (axe) | PDF §E aria-labels; note §7 Decorative Assets |
| AC-A11Y-04 | Every form control, custom ones included, shall have a label (`<label for>`, `aria-label` or `aria-labelledby`). | unit | note §7 Accessible Names |
| AC-A11Y-05 | Custom dropdowns shall expose `role="combobox"`, `role="listbox"`, `role="option"`, `aria-expanded`, `aria-selected`, `aria-haspopup` and `aria-controls`, and work with ArrowUp, ArrowDown, Enter, Escape and Tab. | unit, e2e | note §7 Custom Dropdowns |
| AC-A11Y-06 | Menus shall use `role="menu"` and `menuitem` with arrow-key navigation and Escape to close, returning focus to their trigger. | unit | PDF §E; note §7 |
| AC-A11Y-07 | The Work Queue tabs and the Account Details navigation shall use `role="tablist"`, `tab` and `tabpanel` with arrow-key navigation and a roving `tabindex`. | unit | PDF §E tab focus management |
| AC-A11Y-08 | Toasts shall be announced, info and success through `aria-live="polite"` and errors through `role="alert"`; loading blocks carry `aria-busy="true"`; form submit results are announced. | unit | note §7 Live Regions |
| AC-A11Y-09 | Tables shall use `th scope="col"` headers and an accessible name. | unit | PDF §E Tables |
| AC-A11Y-10 | An axe scan of `/dashboard`, `/accounts/:id` and the open policy dialog, with the `color-contrast` rule disabled, shall find no serious or critical violation. | e2e (axe) | PDF Acceptance "A11y basics"; DEC-34 |
| AC-A11Y-11 | Every element whose accessible name is set shall contain its visible text in that name. | e2e (axe) | PDF §E aria-labels |

### 5.11 Performance (`PERF`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| ~~AC-PERF-01~~ | ~~The Account page's Account Details, Communication and Policies table shall be in `@defer (on viewport; prefetch on idle)` blocks whose `@placeholder` has the block's final height.~~ superseded by AC-PERF-06 | unit, review | note §8 Deferrable Views |
| AC-PERF-02 | The Work Queue rows shall render through `cdk-virtual-scroll-viewport` with a fixed `itemSize`; the other lists are bounded by server pagination or by one account's records. | review | note §8 Virtual Scrolling; DEC-30 |
| AC-PERF-03 | Every `@for` shall track by the item's `id` (and `cdkVirtualForTrackBy` likewise), and templates shall call no component methods, using `computed()` signals or pure pipes. | lint, review | note §8 Stable Tracking; PDF §E trackBy |
| AC-PERF-04 | Sorting, filtering and paging of lists shall be done by the Mock API through query params, not in the client. | unit, review | note §8 Off-Main-Thread; DEC-30 |
| AC-PERF-05 | The account logo shall use `NgOptimizedImage` with `width`, `height` and `priority`. | review | note §8 Image Optimization |
| AC-PERF-06 | The Account page's Account Details, Communication and Policies table shall be in `@defer (on viewport; prefetch on idle)` blocks whose `@placeholder` has the section's design height (1138, 818 and 553 px), the same as its minimum height (AC-UI-17), so the page doesn't jump when the section appears. | unit, review | note §8 Deferrable Views; notes.md section overlap |
| AC-PERF-07 | The PWA work (AC-PWA-*) shall add at most 5 kB to the initial bundle's estimated transfer size that `ng build` reports, compared with the production build of `main` before it. | review | notes.md PWA "Nothing else changes"; DEC-71 |

### 5.12 Charts (`CHART`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-CHART-01 | Charts (Portfolio goals bars, Exposure Distribution, Historical trend, Position, factor bars) shall be drawn with SVG or HTML by the app's own components from API data, with aggregations done in the client. | unit, review | PDF §F Charts; DEC-31 |
| AC-CHART-02 | Each chart shall have a text alternative listing its values (an accessible name or a visually hidden table). | unit | PDF §E; note §7 |

### 5.13 Tests (`TEST`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-TEST-01 | A Playwright happy path shall open the Dashboard, filter My accounts by status, reload and keep the filter, open an account, add a policy as an underwriter, and see it in the Policies table with the updated TOTAL row. | e2e | PDF §G e2e happy-path |
| AC-TEST-02 | The suite shall hold at least 10 unit tests covering components, services and pipes, all passing. | ci | PDF §G 6–10 unit tests |
| AC-TEST-03 | A Playwright test as an underwriter shall add an account, find it with the My accounts search, edit its premium and see the new premium in its row, then delete it and see it gone. | e2e | notes.md account management §5 |
| AC-TEST-04 | A Playwright test as a viewer shall find no "+ New" on My accounts and no "Edit" or "Delete" in a row's actions menu, and opening `/dashboard/accounts/new` by URL shall land on `/dashboard` with the toast "Only underwriters can edit accounts". | e2e | notes.md account management §5 |
| AC-TEST-05 | The shared page checks (`checkPage`) shall fail when any visible text or icon on `/dashboard` or `/accounts/:id` extends outside the border of the card that contains it, at 768, 1280 and 1920 px wide. | e2e | notes.md layout defects, "A check that catches this class of defect"; DEC-52 |
| AC-TEST-06 | The shared page checks shall fail when a badge icon's centre on `/dashboard` or `/accounts/:id` is more than 1 px from its badge's centre, at 768, 1280 and 1920 px wide. | e2e | notes.md layout defects, "A check that catches this class of defect"; DEC-61 |
| AC-TEST-07 | The shared page checks shall fail when the section boxes of two sections overlap on `/dashboard` or `/accounts/:id`, at 768, 1024, 1280, 1920 and 2560 px wide (1080 px high) and at 768×1024, 820×1180, 1024×1366, 1180×820 and 1366×1024, measured after scrolling so every deferred section has rendered; the failure message shall name the page, the viewport size and the two sections. | e2e | notes.md section overlap, "How to test it"; DEC-63; DEC-65 |
| AC-TEST-08 | An e2e test shall run the overlap check of AC-TEST-07 on `/dashboard` and `/accounts/:id` with stretched API responses: long text in names, titles and bodies, and more rows than the seed in every list the page shows. | e2e | notes.md section overlap "long text and more rows"; DEC-64 |
| AC-TEST-09 | The PWA e2e tests (AC-PWA-01 – AC-PWA-12) shall run against a production build served over HTTP, not the dev server, and CI shall run them on every PR. | e2e, ci | notes.md PWA "How to test it" |
| AC-TEST-10 | An e2e test shall delay every `/api` response, open `/dashboard` and `/accounts/:id` (scrolling so every deferred section renders), and check that every loading section (DEC-75) shows a skeleton whose blocks' background colour differs from its card's background colour. | e2e | notes.md loading skeletons, "How to test it"; DEC-75 |

### 5.14 README (`DOC`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-DOC-01 | `README.md` shall have, in this order: a one-sentence overview, the tech stack with the Angular version, the hosted app URL, quick start commands (`npm install`, `npm run start:api`, `npm start`, `npm run generate:api`, `npm test`, `npm run e2e`), a folder map and the traceability table. | review | PDF What to Submit; note §9 Predictable Section Layout |
| AC-DOC-02 | `README.md` shall state the state-management choice (signals) and why, the data fetching, caching and error strategy, the AI tools used and where, and what's done, not done, the trade-offs and next steps. | review | PDF What to Submit; PDF §C "explain the choice in README"; PDF Deadline "note trade-offs" |
| AC-DOC-03 | The traceability table shall map each Brief requirement to one implementation example as a `file:line` link, kept current. | review | note §9 Traceability |
| AC-DOC-04 | `README.md` shall use short bullets, command blocks and tables rather than long prose. | review | note §9 Concise & Scannable |

### 5.15 Account management (`MANAGE`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-MANAGE-01 | An underwriter shall see a "+ New" button on the My accounts toolbar and "Open account", "Edit" and "Delete" in each row's actions menu; a viewer shall see no "+ New" and only "Open account". | unit, e2e | notes.md account management §1; D-DASH.my-accounts; DEC-37 |
| AC-MANAGE-02 | "+ New" shall navigate to `/dashboard/accounts/new` and "Edit" to `/dashboard/accounts/:id/edit`; each route shall open the account form in a CDK dialog over the Dashboard, styled like the policy form dialog, labelled by its title ("New account", "Edit account"), with focus trapped inside and restored on close; Cancel, Escape and the backdrop shall close it and return to `/dashboard` with My accounts' query params unchanged. | e2e, review | notes.md account management §2 |
| AC-MANAGE-03 | A `CanActivate` guard on both account form routes shall let an underwriter in and send a viewer to `/dashboard` with the toast "Only underwriters can edit accounts". | unit, e2e | notes.md account management §1; DEC-09 |
| AC-MANAGE-04 | The edit form shall load the account with `GET /accounts/:id` and fill every field from it; on 404 the app shall navigate to `/dashboard` and show the error toast "Account not found". | unit | DEC-43 |
| AC-MANAGE-05 | The account form shall be a Reactive Form with these sync validators: account name required, trimmed, 2–100 characters; account number required, matching `^\d{5}$`; segment, line, broker, underwriter, status (Active, Under review), appetite (High, Medium, Cautious), winnability (Very Strong, Strong, Medium, Weak) and stage required; renewal date required and a valid date, and on add not before today; premium required, whole dollars, 0 to 10,000,000,000; rated premium optional, whole dollars, 0 to 10,000,000,000; loss ratio (%) optional, 0 to 100 with at most one decimal; triage required, a whole number 0 to 999; address lines 1 and 2 required, at most 100 characters each. | unit | notes.md account management §2 |
| AC-MANAGE-06 | Every select in the account form shall be the shared custom select (AC-POL-09); segment, line, broker, underwriter and stage shall take their options from `GET /accountOptions`, status, appetite and winnability from the form's configuration, and stage shall default to "Submitted" on add. | unit | notes.md account management §2, §4; DEC-40; DEC-50 |
| AC-MANAGE-07 | The account number shall have an async validator calling `GET /accounts/check-unique?accountNumber=&excludeId=` after a 300 ms debounce, with `excludeId` the account's own id on edit, showing "Checking…" while pending and "This account number is already in use" when not unique. | unit | notes.md account management §2 |
| AC-MANAGE-08 | Each invalid account form field, once touched or after a submit attempt, shall show an inline message linked by `aria-describedby`, with `aria-invalid="true"` on the control. | unit | notes.md account management §2; AC-POL-06 |
| AC-MANAGE-09 | Save shall be disabled while the form is invalid or pending and show a loading state until the response; on failure the dialog shall stay open with an error message: a 409 marks the account number "This account number is already in use", a 412 shows "This account was changed elsewhere. Reload to see the latest.", and these requests opt out of the central error toast (AC-DATA-05). | unit | notes.md account management §2; DEC-44 |
| AC-MANAGE-10 | Saving a new account shall `POST /accounts`; on success the dialog closes, My accounts refetches its current page and the success toast "Account added" shows. | unit, e2e | notes.md account management §2 |
| AC-MANAGE-11 | Saving an edit shall `PUT /accounts/:id` with `If-Match` set to the account's `version`; the My accounts row shall show the change at once and revert on failure; on success the dialog closes and the success toast "Account updated" shows. | unit, e2e | notes.md account management §2; DEC-45 |
| AC-MANAGE-12 | "Delete" shall open a CDK dialog with `role="alertdialog"`, titled "Delete <account name>?", reading "This also deletes its policies, messages and work queue items. This can't be undone.", with focus first on Cancel and the Delete button styled as danger (`color.danger`); Cancel and Escape close it without deleting; it has no route. | unit, e2e | notes.md account management §3; DEC-49 |
| AC-MANAGE-13 | Confirming Delete shall remove the row from My accounts at once and send `DELETE /accounts/:id` with `If-Match`; on success the toast "Account deleted" shows and My accounts refetches its page (the previous page when the current one is now empty); on failure the row comes back and the central error toast shows. | unit, e2e | notes.md account management §3 |
| AC-MANAGE-14 | After a successful delete, the Work Queue tabs and rows and the greeting's open-task count shall no longer include the deleted account's work queue items. | unit | notes.md account management §3–4; DEC-46 |
| AC-MANAGE-15 | A new account's Account page shall load without errors, each panel with no data showing its empty state (AC-DATA-11). | e2e | notes.md account management §4 |
| AC-MANAGE-16 | A null rated premium or loss ratio shall show "N/A" in My accounts and on the Account page's Loss Ratio card. | unit | DEC-47 |
| AC-MANAGE-17 | The account form and the delete dialog shall live in `features/dashboard/my-accounts/components/account-form/` and `features/dashboard/my-accounts/components/delete-account-dialog/`. | review | notes.md account management §5; DEC-42 |
| AC-MANAGE-18 | The Mock API shall serve the account endpoints of the Data contract: `GET /accountOptions`, `GET /accounts/check-unique`, and `POST`, `PUT` and `DELETE` on `/accounts` with their validation, conflict, default-field, winnability-record and cascade rules. | e2e | notes.md account management §4; DEC-51 |

### 5.16 Readable code (`CODE`)

These rules hold for every TypeScript file the lint run covers except `*.spec.ts` files and generated code (DEC-56). The reviewer applies them as DEC-57 says.

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-CODE-01 | `npm run lint` shall fail on a file over 250 lines (`max-lines`), a function over 40 lines (`max-lines-per-function`), complexity over 10 (`complexity`), nesting deeper than 3 (`max-depth`) or more than 4 parameters (`max-params`). | lint | notes.md readable code, Lint limits; DEC-56 |
| AC-CODE-02 | `npm run lint` shall fail on a nested ternary (`no-nested-ternary`) and on an exported function or public method without an explicit return type. | lint | notes.md readable code, Lint limits |
| AC-CODE-03 | Class members shall be ordered injected dependencies, then state, then computed values, then public methods, then private methods, and `npm run lint` shall fail on another order. | lint | notes.md readable code, Lint limits; DEC-54 |
| AC-CODE-04 | `npm run lint` shall enforce camelCase for functions and variables, PascalCase for types and classes, and UPPER_CASE for module-level constants (`@typescript-eslint/naming-convention`). | lint | notes.md readable code, Lint limits; DEC-55 |
| AC-CODE-05 | A component, service or store file shall hold only its class: pure helper functions in `<name>.utils.ts`, constants in `<name>.constants.ts` and `interface` and `type` declarations in `models/`; in any file, nothing shall be declared between functions. | lint, review | notes.md readable code, Structure; note §3 Dedicated Models; DEC-59 |
| AC-CODE-06 | A store that would break AC-CODE-01 shall be split by concern (for example query state, the loading pipeline, mutations) into parts that each meet it. | review | notes.md readable code, Structure |
| AC-CODE-07 | Each flow shall keep its state in signals; RxJS shall appear only for HTTP and time-based operators, inside one clearly named pipeline per flow. | review | notes.md readable code, Structure |
| AC-CODE-08 | Names shall say what a thing is or does, with no abbreviations other than common ones (`id`, `url`, `api`). | review | notes.md readable code, Structure |
| AC-CODE-09 | Comments shall explain why, not what; AC IDs shall appear in test names only, never in code comments. | review | notes.md readable code, Structure |

### 5.17 Progressive Web App (`PWA`)

| ID | Criterion | Verify | Source |
|---|---|---|---|
| AC-PWA-01 | `index.html` shall link a web app manifest with `name` "Underwriting Workbench", `short_name` "Workbench", `start_url` `/dashboard`, `display` `standalone`, `theme_color` and `background_color` `#121622` (`color.page`), and PNG icons of 192×192 and 512×512 (purpose `any`) and 512×512 (purpose `maskable`). | e2e | notes.md PWA Installable; DEC-66 |
| AC-PWA-02 | The app icon shall be a bold Manrope "UW" in `color.text-on-primary` on `color.primary-strong`; every manifest icon, the apple-touch-icon and the favicon shall show it, and the maskable icon shall keep it inside the central 80 % safe zone. | visual, review | notes.md PWA Installable "icons from the app's logo"; DEC-72 |
| AC-PWA-03 | The document title shall be "Underwriting Workbench". | e2e | notes.md PWA Installable |
| AC-PWA-04 | `index.html` shall carry a 180×180 `apple-touch-icon`, `apple-mobile-web-app-capable` `yes`, `apple-mobile-web-app-title` "Workbench", `apple-mobile-web-app-status-bar-style` `black` and `theme-color` `#121622`, so iPad "Add to Home Screen" shows the app's icon and name. | e2e, review | notes.md PWA Installable; DEC-66 |
| AC-PWA-05 | Chrome and Edge shall offer "Install app" for the production build: the manifest (AC-PWA-01) and a service worker that controls the page meet their install criteria. | e2e, review | notes.md PWA Installable |
| AC-PWA-06 | The app shall use `@angular/service-worker` (`ngsw-worker.js` with `ngsw-config.json`), registered through `provideServiceWorker` only in production builds; `npm start` and the dev-server e2e tests run without a service worker. In a production build the service worker shall register and take control of the page. | unit, e2e | notes.md PWA Service worker |
| AC-PWA-07 | The service worker shall prefetch the app frame (Domain terms) when installed, so that after one online visit `/dashboard` and `/accounts/:id` open with the network off. | e2e | notes.md PWA Service worker |
| AC-PWA-08 | `GET` requests to `/api` shall use a network-first data group (`freshness`) with a 3 s timeout, falling back to the last cached response; after one online visit to `/dashboard` and `/accounts/:id` (every deferred section scrolled into view), reloading each offline shall show its last loaded data. | e2e | notes.md PWA Data while offline; DEC-69 |
| AC-PWA-09 | `POST`, `PUT`, `PATCH` and `DELETE` requests shall never be cached or replayed, and while offline the app shall send none. | e2e, review | notes.md PWA Data while offline |
| AC-PWA-10 | While offline, a banner below the navigation bar shall read "You're offline: showing the last loaded data" in a `role="status"` region, and it shall go away when the connection comes back; online the banner isn't rendered. | unit, e2e | notes.md PWA Data while offline; DEC-67 |
| AC-PWA-11 | While offline, the controls that start or send a change (DEC-68) shall be disabled with `aria-disabled="true"`, stay focusable, and show the tooltip "You're offline. Reconnect to make changes." on hover and focus, linked by `aria-describedby`; they're enabled again when the connection comes back. | unit, e2e | notes.md PWA Data while offline; DEC-68 |
| AC-PWA-12 | When the service worker reports a new version (`VERSION_READY`), the app shall show the prompt "A new version is available" with a Reload button, which activates the update and reloads the page onto the new version; the prompt stays until Reload or its close button. | unit, e2e | notes.md PWA Updates; DEC-70 |
| AC-PWA-13 | Online, the app's behaviour and look shall be unchanged by the PWA work: no banner or prompt, and at 1920 px the pages still match the designs (AC-DASH-21, AC-ACCT-23). | e2e, visual | notes.md PWA "Nothing else changes" |

## 6. Data contract

Paths are served under `/api`. Query parameters use json-server v0 names.

| Resource | Endpoint | Query support | Used by |
|---|---|---|---|
| session | `GET /session` → `{ id, name, initials }` (singular resource) | none | AC-SHELL-01, AC-SHELL-03 |
| workQueue | `GET /workQueue` → `[{ id, type, priority, account, accountId, line, originator, status, created, due, assigneeId }]` | `_sort`, `_order`, `status`, `type`, `assigneeId` | AC-SHELL-01, AC-DASH-01 – AC-DASH-05 |
| portfolioGoals | `GET /portfolioGoals` → `{ lossRatio: { actual, target }, renewalRetention: { actual, targetMin, targetMax }, newBusiness: { actual, target }, annualGwp: { actual, target } }` (singular resource) | none | AC-DASH-06, AC-DASH-07 |
| news | `GET /news` → `[{ id, title, source, publishedAt, impact }]` | `_sort`, `_order`, `_limit` | AC-DASH-09 |
| accounts | `GET /accounts`, `GET /accounts/:id`, `POST /accounts`, `PUT /accounts/:id`, `DELETE /accounts/:id` → `{ id, name, segment, status, owner, line, broker, renewalDate, premium, ratedPremium, lossRatio, appetite, triage, winnability, address: { line1, line2 }, accountNumber, underwriter, logoUrl, stage, compliance: [{ id, label, done }], metrics: { lossRatioTarget, premiumGrowthPct, writtenPremium, premiumTarget }, version }` (`ratedPremium` and `lossRatio` may be null); 404 when absent | `_page`, `_limit` (with `Link`, `X-Total-Count`), `_sort`, `_order`, `q`, `status`, `appetite` | AC-DASH-10 – AC-DASH-20, AC-ACCT-01 – AC-ACCT-06, AC-ACCT-09, AC-ACCT-10, AC-MANAGE-* |
| accounts (check) | `GET /accounts/check-unique?accountNumber=&excludeId=` → 200 `{ "unique": boolean }`; 400 `{ "error": string }` when `accountNumber` is missing. Registered before the router. | `accountNumber`, `excludeId` | AC-MANAGE-07 |
| accounts (write rules) | `POST /accounts` and `PUT /accounts/:id` → 400 `{ "error": string, "fields": { <field>: string } }` when a required field is missing or breaks a rule of AC-MANAGE-05; 409 `{ "error": string }` when another account has the `accountNumber`; `PUT` → 404 when absent, else 200 with the account, replacing only the form's fields (DEC-41). `POST` → 201 with the account; the server sets `id`, `version: 1`, `owner` (the session's `id`), `logoUrl: null`, `compliance` (KYC verification, Required Documentation, Regulatory approval, Financial Verification, none done) and `metrics` all 0, and creates the account's `winnability` record (DEC-51); a `PUT` that changes `winnability` updates that record (DEC-51). | none | AC-MANAGE-09 – AC-MANAGE-11, AC-MANAGE-18 |
| accounts (delete) | `DELETE /accounts/:id` → 404 `{ "error": string }` when absent; else 200, also deleting the account's policies, messages and their replies, attentionItems, recommendations, winnability record, winnabilityScores and workQueue items | none | AC-MANAGE-13, AC-MANAGE-14, AC-MANAGE-18 |
| accountOptions | `GET /accountOptions` → 200 `{ segments, lines, brokers, underwriters, stages }`, each an array of strings: the distinct `segment`, `line`, `broker` and `underwriter` values of the seed's accounts, sorted alphabetically, and `stages` in stepper order Submitted, Review, Quote, Bind, Issue, Renew (DEC-40) | none | AC-MANAGE-06, AC-MANAGE-18 |
| policies | `GET /policies`, `GET /policies/:id`, `POST /policies`, `PUT /policies/:id` → `{ id, accountId, policyNo, lob, status, effective, expiration, premium, expiringPremium, expiringTech, renewalToTech, renewalTech, lossRatio, version }` | `accountId`, `q`, `status`, `_sort`, `_order` | AC-ACCT-07, AC-ACCT-08, AC-ACCT-19 – AC-ACCT-22, AC-POL-* |
| policies (check) | `GET /policies/check-unique?policyNo=&excludeId=` → 200 `{ "unique": boolean }`; 400 `{ "error": string }` when `policyNo` is missing. Registered before the router. | `policyNo`, `excludeId` | AC-POL-05 |
| policies (write rules) | `POST /policies` and `PUT /policies/:id` with a `policyNo` another policy has → 409 `{ "error": string }`; `POST` sets `version: 1` | none | AC-POL-07, AC-POL-08 |
| concurrency | `PUT`/`PATCH`/`DELETE` on `/accounts/:id`, `/policies/:id`, `/messages/:id`, `/recommendations/:id` accept an `If-Match` header and ignore it; `version` keeps its seeded value (DEC-33) | none | AC-DATA-07, AC-POL-08, AC-MANAGE-11, AC-MANAGE-13 |
| attentionItems | `GET /attentionItems` → `[{ id, accountId, title, detail, linkLabel }]` | `accountId` | AC-ACCT-04 |
| winnability | `GET /winnability/:accountId` → `{ id, score, level, position: { yourScore, marketAvg, topCompetitor }, increasing: [{ factor, impact }], decreasing: [{ factor, impact }] }` (`id` is the account id) | none | AC-ACCT-05, AC-ACCT-12, AC-ACCT-13 |
| winnabilityScores | `GET /winnabilityScores` → `[{ id, accountId, date, score }]` | `accountId`, `_sort`, `_order` | AC-ACCT-12 |
| recommendations | `GET /recommendations`, `PATCH /recommendations/:id` → `{ id, accountId, title, detail, status, version }` (`status`: `open`, `applied`) | `accountId` | AC-ACCT-14 |
| messages | `GET /messages`, `PATCH /messages/:id` → `{ id, accountId, subject, sender, sentAt, body, status, attachments: [{ name, sizeKb }], version }` (`status`: `new`, `responded`, `read`) | `accountId`, `q`, `status`, `_sort`, `_order` | AC-ACCT-15 – AC-ACCT-18 |
| replies | `GET /messages/:id/replies`, `POST /messages/:id/replies` → `{ id, messageId, author, body, sentAt }` | none | AC-ACCT-18 |

## 7. Open questions

### Q-01: What the role guard protects · `resolved` → DEC-09

> "Guard (CanActivate) for a mock role (e.g., underwriter vs viewer)" (PDF §A Routing). No design shows a role.

- **A. (Recommended)** Guard the policy form routes; role from a mock session, switched in the avatar menu.
- **B.** Guard the whole Account page.
- **Defer:** build with A.

**Answer:** Guard the policy form (Recommended)

### Q-02: Where the policy form lives · `resolved` → DEC-10

> "Reactive Forms for editable blocks (e.g., in Account: add/edit Policy)" (PDF §D). D-ACCT.policies-table shows no form or add button.

- **A. (Recommended)** A routed CDK dialog opened by "+ New" and row "Edit".
- **B.** A separate page.
- **C.** Inline row editing.

**Answer:** Routed dialog (Recommended)

### Q-03: Controls whose destination isn't designed · `resolved` → DEC-05

> D-DASH.nav, D-DASH.quick-actions, D-DASH.my-accounts and the Account page show nav tabs, buttons and "View …" links leading to screens the Brief neither designs nor describes.

- **A. (Recommended)** Nav tabs open a shared "Coming soon" page; other controls show an info toast.
- **B.** All show a toast.
- **C.** Render them disabled.

**Answer:** Placeholder page (Recommended)

### Q-04: What the Accounts tab opens · `resolved` → DEC-06

> D-ACCT.nav marks Accounts active and the breadcrumb reads "Dashboard // Accounts // Maritime Logistics Corp", but no accounts list is designed.

- **A. (Recommended)** An accounts list page reusing the My accounts table.
- **B.** The Dashboard's My accounts.
- **C.** A Coming soon page.

**Answer:** Dashboard's My accounts

### Q-05: Font family · `resolved` → DEC-32

> Every glyph in DASHBOARD.svg and ACCOUNT GENERAL.svg (D-DASH.header and all regions) is outlined, so the font family can't be read from the designs, and the Brief names none.

- **A. (Recommended)** Manrope, whose wide, geometric shapes (single-storey "g", round "o", slanted "t") match the outlined glyphs most closely.
- **B.** Inter.
- **C.** The system UI font stack.
- **Defer:** build with Manrope.

**Answer:** Manrope (Recommended)

### Q-06: Optimistic concurrency on the Mock API · `resolved` → DEC-33

> "For state-mutating requests (PUT, PATCH, DELETE), include the resource's current version token/ETag in the If-Match … header to enforce optimistic concurrency control and prevent lost updates (409 Conflict / 412 Precondition Failed)" (note §4). json-server ignores `If-Match` unless the Mock API checks it.

- **A. (Recommended)** The Mock API enforces it: policies, messages and recommendations carry an integer `version`; a write without `If-Match` gets 428, one whose `If-Match` differs from the current version gets 412 `{ "error", "version" }`, and a successful write increments `version`.
- **B.** The client sends `If-Match`, and the Mock API ignores it.
- **Defer:** build with A.

**Answer:** Client-only header

### Q-07: Colour contrast of the designs' own colours · `resolved` → DEC-34

> "A11y basics" (PDF Acceptance) and AC-A11Y-10's axe scan. These design pairs are under WCAG AA's 4.5:1 for normal text: `#3E4557` on `#232838` 1.53:1 (My accounts search placeholder, D-DASH.my-accounts); `#E5E7EB` on `#3BB979` 2.02:1 ("88%", D-DASH.portfolio-goals); `#FFFFFF` on `#3BB979` 2.50:1 (green loss-ratio pills, D-DASH.my-accounts, D-ACCT.policies-table); `#596275` on `#1E2233` 2.57:1 (header search placeholder, D-DASH.header); `#596376` on `#1E2233` 2.61:1 (goal target labels "TG:55%", D-DASH.portfolio-goals); `#B93B3B` on `#232838` 2.62:1 (rate change "6.1%", D-ACCT.policies-table); `#F5F7FA` on `#3B82F6` 3.43:1 (selected Work Queue tab); `#FFFFFF` on `#3B82F6` 3.68:1 (active Dashboard tab, Quick actions, "+ New", Reply); `#3B82F6` on `#252A3D` 3.87:1 (selected "Winnability" item, D-ACCT.details-nav); `#3B82F6` on `#232838` 3.99:1 and on `#1E2233` 4.29:1 (premium values, "See all factors" and other links); `#8A8B98` on `#252A3D` 4.22:1 (secondary text in inner cards).

- **A. (Recommended)** Keep the designs' colours; AC-A11Y-10 requires AA contrast only for colours the app adds (focus rings, toasts, dialog, form errors, paginator), and the README notes the gap.
- **B.** Fix them: add AA-passing variants where text fails (dark text on green pills, a darker blue behind white text, lighter placeholders and secondary text) and require AA contrast everywhere.
- **C.** Keep the designs' colours and drop contrast from the AC entirely.
- **Defer:** build with A.

**Answer:** Drop contrast from the AC

### Q-08: Active nav tab colour · `resolved` → DEC-35

> D-DASH.nav fills the active Dashboard tab with `#3B82F6` (white text 3.68:1); D-ACCT.nav fills the active Accounts tab with `#1E40AF` (white text 8.72:1). One nav component can't match both without a rule.

- **A. (Recommended)** `color.primary-strong` (`#1E40AF`) on every page, as on the Account page.
- **B.** `color.primary` (`#3B82F6`) on every page, as on the Dashboard.
- **C.** Each page as designed: `#3B82F6` on the Dashboard, `#1E40AF` elsewhere.
- **Defer:** build with A.

**Answer:** #1E40AF everywhere (Recommended)

### Q-09: The winnability record of a new or edited account · `resolved` → DEC-51

> "a `winnability` record for the new id with the chosen level, a score to match and empty factors" (notes.md account management §4). The notes give no score per level and no `position` values (your score, market average and top competitor feed the Position bars in D-ACCT.winnability-summary). They also don't say whether editing an account's Winnability updates that record. In the seed, Very Strong scores 81–83, Strong 69–72, Medium 52–55 and Weak 35–38.

- **A. (Recommended)** Score per level Very Strong 82, Strong 70, Medium 54, Weak 36. `position.yourScore` is that score, and `marketAvg` and `topCompetitor` are the rounded mean and the highest of the other accounts' scores. A `PUT` that changes `winnability` updates the record's level, score and `yourScore`, and keeps its factors and history.
- **B.** As A for a new account, but a `PUT` leaves the record alone, so after an edit the Account page keeps the old level and score.
- **C.** As A, but a new record has `position: null` and the Position bars show their empty state.
- **Defer:** build with A.

**Answer:** Map level, sync on edit (Recommended)

### Q-10: The app icon · `resolved` → DEC-72

> "Make the icons from the app's logo" (notes.md PWA, Installable). The app has no logo: D-DASH.header shows only the greeting, search and avatar, the only logo in the Brief is the Maritime Logistics account's PNG, and the favicon is Angular's default.

- **A. (Recommended)** A bold Manrope "UW" monogram in white on `color.primary-strong` (`#1E40AF`), a rounded square; the maskable icon keeps it inside the safe zone, and the favicon becomes the same icon.
- **B.** The Dashboard tab's icon (`nav-dashboard.svg`) in white on `#1E40AF`.
- **C.** The human adds an app logo to `specs/` as a new Brief file.
- **Defer:** build with A.

**Answer:** "UW" monogram (Recommended)

## 8. Decisions

- **DEC-01** (agent: typos and leaked entities in design text): the app shows "Property" (design "Prorerty"), "Medium" ("Meduim"), "DECISION SUPPORT" ("DESICION SUPPORT"), "Risk Models" ("Risks Models"), "Assigned to me (12)" ("Assigned to me(12)"), "Review details" ("Review details link"), "client's" ("client&#39;s"), and month-first dates ("3/13/2026", "3/13/2027") for the design's day-first "13/03/2026" and "13/03/2027".
- **DEC-02** (agent: non-English Brief text is translated and becomes normative): "no hardcoded arrays в компонентах" → no hard-coded data arrays in components; "без ручных пересчётов" → derived values without manual recalculation; "UX ошибок" → error UX; "без готовых admin-тем" → no ready-made admin themes; "Данные — из API (агрегации на клиенте)" → chart data from the API, aggregated in the client; "Angular Testing Library приветствуется" → Angular Testing Library is welcome.
- **DEC-03** (agent: the Dashboard's repeated "Admin" tabs and arrows are filler showing overflow): the nav has seven tabs (Dashboard, Accounts, Brokers, Submissions, Organizations, Goals & Rules, Admin), as D-ACCT.nav shows; the arrow buttons appear only when the row overflows.
- **DEC-04** (agent: the Brief's "Angular 17+" and "Signals or NgRx"): the house rules' Angular 22 satisfies "17+", and UI state uses signals, not NgRx.
- ~~**DEC-05** (from Q-03 (answered)): Brokers, Submissions, Organizations, Goals & Rules and Admin route to a shared "Coming soon" page with their tab active. Quick actions, My accounts "+ New", the Needs Attention links, "View history", "View trend", "See history" and the Account Details items other than Winnability show the info toast "Not available in this demo". "See all factors" has its target on the page, so it scrolls to the Winnability panel.~~ superseded by DEC-36
- **DEC-06** (from Q-04 (answered)): the Accounts tab and the breadcrumb's "Accounts" navigate to `/dashboard` and scroll My accounts into view; the Accounts tab is active only on `/accounts/:id`. There is no `/accounts` list route.
- **DEC-07** (agent: the header search has no described behaviour, and My accounts is the only account search): Enter in the header search navigates to `/dashboard?q=<term>`.
- **DEC-08** (agent: the session fields the header needs): `GET /session` returns `{ id: 1, name: "Arthur", initials: "AR" }`; the role isn't part of the session, it's chosen in the avatar menu (DEC-09).
- **DEC-09** (from Q-01 (answered)): the role is `underwriter` or `viewer`, switched in the avatar menu, kept in `localStorage`, default `underwriter`, and sent as `Authorization: Bearer mock-token-<role>`. A `CanActivate` guard protects the policy form routes; a viewer sees no add or edit controls and a direct URL sends them to the Account page with a toast.
- **DEC-10** (from Q-02 (answered)): the policy form is a CDK dialog opened by child routes `policies/new` and `policies/:policyId/edit` of `/accounts/:id`, reached from a "+ New" button on the Policies toolbar (styled like the Dashboard's "+ New") and an "Edit" item in each row's actions menu. Save updates the table and totals optimistically and rolls back on failure.
- **DEC-11** (agent: the design's policy numbers are 8 digits while the Brief's seed uses "PL-2025-0001"): the policy-number pattern `^[A-Z0-9-]{4,20}$` accepts both.
- **DEC-12** (agent: thresholds read from the designs' pills, 22/25/32% green, 38/55/58.3% amber, 67/78% red): a loss-ratio pill is `color.success` below 35%, `color.warning` from 35% to below 60%, `color.danger` from 60%.
- **DEC-13** (agent: formats and formulas read from the designs): Dashboard dates `MM/DD/YYYY`, Account page dates `M/D/YYYY`; Dashboard money compact (`$2.3M`, `$875K`), Account page money in whole dollars with thousands separators, cents only when not whole (`$64,829.83`). Rate change = (premium − expiringPremium) ÷ expiringPremium, shown in `color.danger` from 5%. The TOTAL row's rate change uses the sums over policies with an expiring premium above 0; its loss ratio is the premium-weighted mean of the policies that have one. The designs' sample totals ("6.9%", "58.3%") don't follow from their rows and aren't reproduced.
- **DEC-14** (agent: tab and greeting counts the design leaves undefined): "Assigned to me" counts items whose `assigneeId` is the session's `id`; "Pending Review" items whose status is Pending Review; "Referrals" items whose type is Underwriter Referral. Open tasks (greeting) are assigned items whose status isn't Completed.
- **DEC-15** (agent: the designs draw four filled dots for every level, Very Strong, Strong and Medium alike): the four dots are decoration (`aria-hidden`), drawn as designed; the level name carries the meaning.
- **DEC-16** (agent: the news dots' colours need a field the Brief's seed lacks): news items gain `impact` (`high`, `medium`, `low`); the title is shown, as in the design, and `source` and `publishedAt` drive ordering only.
- **DEC-17** (agent: seed fields the designs show): beyond the Brief's seed, `accounts` gain `line`, `broker`, `renewalDate`, `premium`, `ratedPremium`, `lossRatio`, `appetite`, `triage`, `winnability`, `address`, `accountNumber`, `underwriter`, `logoUrl`, `stage`, `compliance`, `metrics`; `policies` gain `expiringPremium`, `expiringTech`, `renewalToTech`, `renewalTech`, `lossRatio`, `version` (`premium` is the renewal premium; `effective` and `expiration` may be null); `workQueue` gains `accountId`, `line`, `originator`, `status` (New, Pending Review, Completed), `created`, `assigneeId`; and the resources `session`, `portfolioGoals`, `attentionItems`, `winnability`, `winnabilityScores`, `recommendations`, `messages` and `replies` are added, as the Data contract lists. Seed values follow the designs' sample data.
- **DEC-18** (agent: the Filter, Sort and Group buttons have no designed menus): Filter opens a CDK panel of custom selects, Sort a CDK menu, Group a CDK menu, with the options the ACs list; grouping happens in the client over the rows shown.
- **DEC-19** (agent: the Brief asks for pagination in query params, the design shows four rows and no paginator): My accounts pages 10 rows at a time with a paginator styled from the tokens below the table.
- ~~**DEC-20** (agent: row actions menus have no designed content): row actions menus hold "Open account" (Work Queue, My accounts) or "Edit" (Policies, underwriters only).~~ superseded by DEC-37
- **DEC-21** (agent: only the Winnability panel of Account Details is designed): the side navigation is shown as designed with fixed section counts (4, 6, 2), Winnability is the only panel, and the other items show the info toast.
- **DEC-22** (agent: the design's exposure shares, 71.4/20/8.6%, are the Marine Cargo, General Liability and Workers Comp premiums over their sum): Exposure Distribution shows each line's share of the summed premium of the account's policies, the top three by share.
- **DEC-23** (agent: the stepper's reading): `stage` names the last completed step; in the design `stage` is Issue, so Renew is the next step.
- **DEC-24** (agent: replies and attachments have no designed interaction, and the two NEW cards in D-ACCT.communication differ only in border colour, `#1E40AF` and `#3B82F6`, read as resting and hovered): Reply opens an inline form under the message; a sent reply appears beneath it and sets the message to Responded; the attachments chip toggles a list of file names, with no download.
- **DEC-25** (agent: note §6 requires ngx-translate but names no locales): English is the only locale.
- **DEC-26** (agent: note §1 prefers CDK, and the Brief forbids ready-made admin themes): no Angular Material components are used.
- **DEC-27** (agent: note §3's file naming wins over the Angular 20+ style guide's suffix-less names): components are named `<name>.component.ts`; the template's own scaffold files keep their names.
- **DEC-28** (agent: no tablet design exists): the tablet layout (768–1279 px) is the one AC-UI-05 describes; 1280 px and wider follows the designs.
- **DEC-29** (agent: `@angular/animations` is deprecated in Angular 22, and note §2 allows the native primitives): enter and leave animations use `animate.enter` and `animate.leave` with CSS transitions; `@angular/animations` isn't used.
- **DEC-30** (agent: note §8's Web Workers apply to large client-side datasets, and this app has none): lists are sorted, filtered and paged by the Mock API, the Work Queue is virtualised, and client-side aggregation over one account's records stays on the main thread.
- **DEC-31** (agent: the Brief allows "any lightweight lib or Canvas/SVG"): charts are hand-built SVG/HTML components, with no chart library.
- **DEC-32** (from Q-05 (answered)): the app's font family is Manrope (`font.family`).
- **DEC-33** (from Q-06 (answered)): the client sends `If-Match` with the resource's `version` on every `PUT`, `PATCH` and `DELETE`, and the Mock API ignores it: no 412 or 428 from the Mock API, and `version` keeps its seeded value. The client's 412 handling (AC-POL-08) is tested with mocked responses; a duplicate policy number (409) is the Mock API's real failure path.
- **DEC-34** (from Q-07 (answered)): the axe scan in AC-A11Y-10 runs without the `color-contrast` rule; the designs' colours are kept, and no AC requires a contrast level.
- **DEC-35** (from Q-08 (answered)): the active nav tab is filled with `color.primary-strong` (`#1E40AF`) on every page, the Dashboard included, as D-ACCT.nav shows.
- **DEC-36** (agent: notes.md account management replaces the My accounts "+ New" part of DEC-05): Brokers, Submissions, Organizations, Goals & Rules and Admin route to a shared "Coming soon" page with their tab active. Quick actions, the Needs Attention links, "View history", "View trend", "See history" and the Account Details items other than Winnability show the info toast "Not available in this demo". "See all factors" has its target on the page, so it scrolls to the Winnability panel. My accounts "+ New" opens the account form (AC-MANAGE-02).
- **DEC-37** (agent: notes.md account management §1 extends DEC-20): the Work Queue row actions menu holds "Open account". The My accounts menu holds "Open account", plus "Edit" and "Delete" for underwriters. The Policies menu holds "Edit", for underwriters only.
- **DEC-38** (agent: seed field from notes.md account management §4): `accounts` gain `version`, seeded 1, and the Mock API ignores `If-Match` on them as DEC-33 says.
- **DEC-39** (agent: notes.md names the Account page's sections but not their folders): section folders take the names of the components already merged: `account-header`, `needs-attention`, `account-status`, `compliance`, `account-details`, `performance-metrics`, `policy-cards`, `communication` and `policies-table`. The Dashboard's take the names the notes' example gives. The policy form and its dialog belong to `policies-table`, the only section that opens them.
- **DEC-40** (agent: the form needs "Submitted" as the default stage and the stepper's order, and the seed uses all six steps): `GET /accountOptions` derives its lists from the seed's accounts when the server starts, sorted alphabetically. Its `stages` are always the six stepper steps in order.
- **DEC-41** (agent: json-server's `PUT` replaces the whole record, which would drop the fields the form doesn't hold and break the Account page): `PUT /accounts/:id` replaces only the form's fields, keeping `id`, `owner`, `logoUrl`, `compliance`, `metrics` and `version`.
- **DEC-42** (agent: notes.md code organisation §2 rule 5 puts every component other than a section's main one in `components/<name>/`): the account form and the delete dialog sit in `my-accounts/components/account-form/` and `my-accounts/components/delete-account-dialog/`.
- **DEC-43** (agent: the edit route can be opened by URL, so the form can't rely on the row's data): the edit form loads the account with `GET /accounts/:id` and handles a 404 as the Account page's resolver does (AC-ACCT-01).
- **DEC-44** (agent: the notes say only that the dialog stays open with an error message): a 409 or 412 on save shows in the dialog, and the save requests opt out of the central error toast. Delete keeps the central toast, as the notes say.
- **DEC-45** (agent: the notes ask for a refetch after add and delete, but not after edit): an edit updates the row in place, and My accounts doesn't refetch. A row whose new values would sort or filter it elsewhere stays put until the next query.
- **DEC-46** (agent: deleting an account also deletes its Work Queue items, which the Dashboard shares through `shareReplay` (AC-DATA-09)): after a successful delete the shared work queue data is fetched again.
- **DEC-47** (agent: the form makes rated premium and loss ratio optional, and AC-ACCT-20 already shows "N/A" for a missing loss ratio): a null rated premium or loss ratio shows "N/A".
- **DEC-48** (agent: a child component's import of its feature's `models/`, `state/` or `data/` climbs three levels, which AC-ARCH-17 forbids): such an import uses the `@features/…` alias.
- **DEC-49** (agent: the notes name only Cancel for the delete dialog, and an alert dialog shouldn't close on a stray click): Cancel and Escape close the delete dialog; the backdrop doesn't.
- **DEC-50** (agent: notes.md allows the fixed lists in the form's configuration): the status, appetite and winnability option lists count as menu configuration under AC-DATA-01.
- **DEC-51** (from Q-09 (answered)): `POST /accounts` creates the account's `winnability` record with id = the account id, the chosen `level`, a score by level (Very Strong 82, Strong 70, Medium 54, Weak 36) and empty `increasing` and `decreasing` lists. Its `position.yourScore` is that score; `marketAvg` and `topCompetitor` are the rounded mean and the highest of the other accounts' scores. A `PUT /accounts/:id` that changes `winnability` updates the record's `level`, `score` and `position.yourScore`, and keeps its factors and `winnabilityScores`.
- **DEC-52** (agent: notes.md checks "visible" text and icons against "the card that contains it"): the layout check (AC-TEST-05) measures each text or icon by its visible box: content clipped by a scroll container inside the card (Work Queue rows, the policy cards row, tables that scroll at tablet widths) or truncated with an ellipsis counts only by the part shown. Text and icons outside any card (page headings, the breadcrumb) and overlays (menus, dialogs, toasts) aren't checked.
- **DEC-53** (agent: notes.md asks for "a sensible minimum" without a number): the Exposure Distribution track is at least 80 px wide; at 1920 px the card has room for the design's proportions, which AC-ACCT-23 judges.
- **DEC-54** (agent: `@typescript-eslint/member-ordering` can't tell `inject()`, signal and `computed()` fields apart): `@typescript-eslint/member-ordering` orders fields, then the constructor, then public methods, then private methods, with protected methods (used by templates) counted as public; a local rule in `eslint-rules/` orders the fields: `inject()` fields first, then state (signals, inputs, outputs, queries and other fields), then `computed()` values.
- **DEC-55** (agent: a guard, interceptor, resolver or validator held in a module-level `const` is a function): function-valued module-level constants use camelCase (`authorizationInterceptor`, `accountResolver`); every other module-level constant uses UPPER_CASE (`routes` → `DASHBOARD_ROUTES`, `appConfig` → `APP_CONFIG`). Constants inside functions stay camelCase.
- **DEC-56** (agent: the lint limits target the app's code, and the Mock API stays as T-01 left it): AC-CODE-01 – AC-CODE-04 apply to every TypeScript file the lint run covers (`src/`, `e2e/` support files, TypeScript config files) except `*.spec.ts` files and `src/app/api/generated/`. Templates, `mock-api/*.mjs`, `eslint-rules/`, `hosting/` and `scripts/` are outside them.
- **DEC-57** (agent: the review rule says how the reviewer applies the code rules, not what the app does): the reviewer treats a break of AC-CODE-01 – AC-CODE-09 in a PR's own changes as blocking, and one in code the PR doesn't touch as a non-blocking note.
- **DEC-58** (agent: `withViewTransitions()` starts a transition on every navigation, query-param ones and routed dialogs included): the page transition runs only when navigation changes the page component; navigation that changes only query params (My accounts state, the Work Queue tab) or opens or closes a routed dialog skips it. AC-UI-06's "route changes" means this page transition.
- **DEC-59** (agent: notes.md readable code puts types in `models/` and extends the one-class rule to services and stores): AC-ARCH-04 and AC-ARCH-13 are superseded by AC-CODE-05; the `types/` folder AC-ARCH-04 allowed isn't used (none exists in the code).
- **DEC-60** (agent: in D-DASH.header the header has a full-width divider, and in D-DASH.nav the navigation bar has no fill of its own): above 1920 px the header's background and divider span the window, the navigation bar's content moves into the content column, and the page background (`color.page` with its glow) fills the window.
- **DEC-61** (agent: notes.md gives the badge check's tolerance but not its pages or widths): the badge check runs on `/dashboard` and `/accounts/:id` at 768, 1280 and 1920 px, as the overflow check does. Initials avatars hold text, not an icon, so they aren't badges.
- **DEC-62** (agent: AC-DASH-05, AC-ACCT-08, AC-ACCT-19 and AC-UI-05 ask for scrolling inside a section, which "as tall as its content" must not undo): a section may keep the inner scroll container its AC asks for (the Work Queue rows, the policy cards row, the Policies table body under its sticky header, wide tables at tablet widths); the section itself grows to hold that container, its toolbar and its other content, so nothing spills out of it.
- **DEC-63** (agent: notes.md says the card check misses this because "the whole card spills past its section", so a section's slot alone can't be measured): a section's box (Domain terms) is the union of the border boxes of the section's element and its visible descendants, each clipped by any scroll container inside the section; overlays (menus, dialogs, toasts, tooltips) aren't counted. Two sections overlap when their boxes intersect by more than 1 px both horizontally and vertically. The sections are the ones AC-ARCH-08 names, and the failure message names them that way (`account-details`, `communication`).
- **DEC-64** (agent: notes.md asks that the layout hold "with long text and with more rows than the seed data has", and the Mock API and seed stay as T-01 left them): the stretched-data test replaces the page's API responses in Playwright (`page.route`) instead of changing the seed: at least three times the seed's rows in each list, and names, titles and message bodies several times their seed length.
- **DEC-65** (agent: notes.md requires no overlap "at every width from 768 px to 2560 px" but its test list stops at 1920 px): the overlap check also runs at 2560 px, and the plain widths use a 1080 px high viewport, as the existing page checks do.
- **DEC-66** (agent: notes.md takes the manifest colours "from the design tokens" without naming them, and the app's header and page are `color.page`): `theme_color` and `background_color` are `color.page` (`#121622`), as is the `theme-color` meta tag, and the iOS status bar style is `black`, which leaves the page below the status bar.
- **DEC-67** (agent: notes.md doesn't say how the app knows it is offline): the app is offline while `navigator.onLine` is false, following the `online` and `offline` events; a failed request alone doesn't show the banner. The banner sits below the navigation bar inside the content column, styled from tokens like Needs Attention (`color.warning` border on `color.surface`), and pushes the page content down.
- **DEC-68** (agent: notes.md says "actions that change data are disabled" without listing them): the controls disabled offline are My accounts "+ New" and the row menu's "Edit" and "Delete", the Policies toolbar "+ New" and the row menu's "Edit", the Recommendations "Apply", the Communication "Reply" and "Send", and the Save buttons of the account and policy forms and the delete dialog's Delete. A form dialog already open stays open with Save disabled. `aria-disabled` (not `disabled`) keeps them focusable, so keyboard users reach the tooltip.
- **DEC-69** (agent: notes.md asks for "a short timeout" without a number): the `/api` data group uses `strategy: freshness` with `timeout: 3s`; its cache size and age are left to /plan.
- **DEC-70** (agent: notes.md names only the Reload button, and a prompt with no way to close it blocks the toast area): the new-version prompt sits where toasts appear (AC-UI-08) but doesn't auto-dismiss; it has a close button, named "Dismiss", that hides it until the next new version.
- **DEC-71** (agent: notes.md allows growth of "a few kB" without a number or a measure): at most 5 kB of the initial bundle's estimated transfer size as `ng build` reports it.
- **DEC-72** (from Q-10 (answered)): the app icon is a bold Manrope "UW" monogram in `color.text-on-primary` (`#FFFFFF`) on `color.primary-strong` (`#1E40AF`), a rounded square; the maskable icon keeps the monogram inside the safe zone, and the favicon, the apple-touch-icon and every manifest icon show it.
- **DEC-73** (agent: notes.md puts the blocks "inside the card" and names `surface-sunken` or `border` as example tones): the skeleton is a card like the real ones (`color.surface` fill, 1 px `color.border` stroke, `radius.card`) whose blocks are `color.border` (`#313B54`), about 1.4:1 against `color.surface` and 1.6:1 against `color.page`; `color.surface-sunken` is not used because it is almost the page colour (about 1.1:1 against `color.page`). Blocks have rounded ends (`radius.pill`). The shimmer's highlight is a token colour at reduced opacity, never a new raw colour.
- **DEC-74** (agent: notes.md allows a shimmer or a stronger pulse, and its "How to test it" names the shimmer class): the skeleton uses a shimmer, and `animate-pulse` goes. The shimmer is a continuous loop, not a state change, so AC-UI-06's 150–300 ms doesn't apply to it; it still animates only composited properties. Under reduced motion AC-UI-09 holds and the shimmer is off.
- **DEC-75** (agent: "every loading section" needs a fixed list for the e2e check): the loading sections are those that fetch their own data after the page shows. On the Dashboard: Work Queue, Portfolio goals, Market intelligence and My accounts. On the Account page: Needs Attention, Exposure Distribution, Policies cards, Winnability summary, Winnability factors, Recommendations, Communication and the Policies table. The Account header, the Winnability, Loss Ratio and Premium Growth cards, Account Status and Compliance render from the account the resolver loaded before the page activates (AC-ACCT-01), and Quick actions hold no data, so these show no skeleton. The Work Queue, which shows no loading state today, gains the shared skeleton, as AC-DATA-11 already requires.
- **DEC-76** (agent: before a deferred section's code arrives it is loading too, and its placeholder is an empty box today): the `@defer` placeholders of Account Details, Communication and the Policies table (AC-PERF-06) show the shared skeleton at the section's design height, so a section looks the same while its code loads and while its data loads.
- **DEC-77** (agent: notes.md asks for a skeleton that "roughly follows the section's final layout" and for one shared skeleton, not one per section): the shared skeleton takes its shape as an input, `rows` (a heading bar, then table or list rows) or `lines` (a heading bar, then text lines), and fills its height with as many rows or lines as fit. Tables and lists (Work Queue, My accounts, Market intelligence, Needs Attention, Policies cards, Winnability factors, Recommendations, Communication, the Policies table) use `rows`; the others use `lines`.

## 9. Brief coverage

| Brief item | Covered by |
|---|---|
| PDF Goal · Implement dashboard and account screen from screenshots | AC-DASH-21, AC-ACCT-23 |
| PDF Goal · All code, comments, commits, PR/README in English | Out of scope: enforced for every project by the Pipeline template (CLAUDE.md) |
| PDF §1 · Navigation bar (active tab Dashboard) | AC-SHELL-04, AC-SHELL-05, AC-SHELL-06, AC-SHELL-07 |
| PDF §1 · Work Queue with tabs + table | AC-DASH-01, AC-DASH-02, AC-DASH-03, AC-DASH-04, AC-DASH-05 |
| PDF §1 · Portfolio Goals with progress indicators | AC-DASH-06, AC-DASH-07 |
| PDF §1 · Quick Actions with buttons | AC-DASH-08 |
| PDF §1 · Market Intelligence with news items | AC-DASH-09 |
| PDF §1 · My Accounts table with filters, triage, statuses, and colors | AC-DASH-10 – AC-DASH-20 |
| PDF §2 · Header with account name + general info | AC-ACCT-01, AC-ACCT-02, AC-ACCT-03, AC-ACCT-04 |
| PDF §2 · Performance Metrics | AC-ACCT-05, AC-ACCT-06, AC-ACCT-07 |
| PDF §2 · Policies | AC-ACCT-08 |
| PDF §2 · Account Status & Compliance | AC-ACCT-09, AC-ACCT-10 |
| PDF §2 · Winnability (graphs + recommendations) | AC-ACCT-11, AC-ACCT-12, AC-ACCT-13, AC-ACCT-14 |
| PDF §2 · Communication (messages, attachments, replies) | AC-ACCT-15, AC-ACCT-16, AC-ACCT-17, AC-ACCT-18 |
| PDF §2 · Policies Table (bottom section) | AC-ACCT-19, AC-ACCT-20, AC-ACCT-21, AC-ACCT-22 |
| PDF §A · Angular 17+, standalone components, new control flow | AC-ARCH-01, DEC-04 |
| PDF §A · Strict TypeScript + ESLint | Out of scope: enforced for every project by the Pipeline template |
| PDF §A · Folder structure core/, shared/, features/ | AC-ARCH-02 |
| PDF §A · Lazy-loaded feature routes for Dashboard and Account | AC-ARCH-06, AC-SHELL-08 |
| PDF §A · Query params reflect filters/sort/pagination; state restored on reload | AC-DASH-02, AC-DASH-17 |
| PDF §A · Route Resolver for Account detail | AC-ACCT-01 |
| PDF §A · Guard (CanActivate) for a mock role | AC-POL-03, AC-POL-01, AC-SHELL-03 |
| PDF §B · Data from a mock API, no hardcoded arrays | AC-DATA-01 |
| PDF §B · Interceptor for mock Authorization header | AC-DATA-04 |
| PDF §B · Centralized error handling mapped to toasts | AC-DATA-05 |
| PDF §B · switchMap "last request wins", shareReplay caching | AC-DATA-09, AC-DATA-10, AC-DASH-12 |
| PDF §B · Error, loading, empty UI states | AC-DATA-11, AC-DASH-20 |
| PDF §B · takeUntilDestroyed() | AC-DATA-12 |
| PDF §C · Signals or NgRx, explain in README | AC-STATE-01, AC-DOC-02, DEC-04 |
| PDF §C · Derived/computed state | AC-STATE-02, AC-ACCT-21 |
| PDF §C · State scoped per feature | AC-STATE-01 |
| PDF §D · Reactive Forms for editable blocks (add/edit Policy) | AC-POL-01, AC-POL-02, AC-POL-04 |
| PDF §D · Sync validators + one async validator with debounce | AC-POL-04, AC-POL-05 |
| PDF §D · Inline messages, disabled states, submit-loading, optimistic update + rollback | AC-POL-06, AC-POL-07, AC-ACCT-14, AC-ACCT-18 |
| PDF §E · Responsive (desktop/tablet) | AC-UI-05, AC-UI-03 |
| PDF §E · Keyboard navigation, aria-labels | AC-A11Y-02, AC-A11Y-03, AC-A11Y-05, AC-A11Y-06, AC-A11Y-07 |
| PDF §E · Angular Material/CDK selectively, no admin themes | AC-UI-02, DEC-26 |
| PDF §E · Tables: trackBy, sticky headers, active rows, tab focus | AC-PERF-03, AC-DASH-05, AC-ACCT-19, AC-DASH-18, AC-A11Y-07, AC-A11Y-09 |
| PDF §F · Simple charts for Performance/Winnability from API data | AC-CHART-01, AC-CHART-02, AC-ACCT-07, AC-ACCT-12 |
| PDF §G · 6–10 unit tests | AC-TEST-02 |
| PDF §G · At least 1 e2e happy-path | AC-TEST-01 |
| PDF §G · Test scripts in package.json, passing | Out of scope: enforced for every project by the Pipeline template |
| PDF §H · NPM scripts start, start:api, build, lint, test, e2e | Out of scope: enforced for every project by the Pipeline template |
| PDF §H · GitHub Actions running lint, test, build on PR | Out of scope: enforced for every project by the Pipeline template |
| PDF Mock API · json-server seed (accounts, policies, workQueue, news) | Data contract; DEC-17 |
| PDF Mock API · Endpoints for filters/sort/pagination | AC-DASH-13, AC-DASH-14, AC-DASH-16, AC-PERF-04 |
| PDF Mock API · GET /policies/check-unique for the async validator | AC-POL-05 |
| PDF Hosting · Host publicly, URL in README | Flagged for /plan: Hosting; AC-DOC-01 |
| PDF AI Tools · AI tools allowed, hand-made architecture reviewed | Out of scope: informs how work is judged |
| PDF What to Submit · Links to deployed app and GitHub repo | Out of scope: the submission itself |
| PDF What to Submit · README contents | AC-DOC-01, AC-DOC-02 |
| PDF What to Submit · Optional Loom demo | Out of scope: optional, the human's |
| PDF Acceptance Criteria & Scorecard · all items | AC-DASH-21, AC-ACCT-23, AC-ARCH-01, AC-STATE-01, AC-DATA-10, AC-POL-05, AC-A11Y-10, AC-TEST-01 |
| PDF Rubric (100 pts) | Out of scope: informs how work is judged |
| PDF Deadline · Timebox, note trade-offs in README | AC-DOC-02 |
| note §1 · Tailwind CSS | AC-UI-01 |
| note §1 · Angular CDK & Material boundaries | AC-UI-02, DEC-26 |
| note §1 · Custom scrollbars, no horizontal scrollbars | AC-UI-03 |
| note §1 · Select & dropdown styling | AC-UI-04 |
| note §2 · Soft state transitions | AC-UI-06 |
| note §2 · Animated validation feedback | AC-UI-07 |
| note §2 · Animated toasts | AC-UI-08 |
| note §2 · Angular animations & native enter/leave | AC-UI-07, DEC-29 |
| note §2 · GPU-composited properties & reduced motion | AC-UI-06, AC-UI-09 |
| note §3 · Feature-based architecture | AC-ARCH-02 |
| note §3 · Component encapsulation | AC-ARCH-03, DEC-27 |
| note §3 · Dedicated models & types | AC-CODE-05 |
| note §3 · SVG assets organization | AC-ARCH-05 |
| note §4 · OpenAPI single source of truth | AC-DATA-02 |
| note §4 · Client generation via ng-openapi | AC-DATA-02 |
| note §4 · Generated output directory, read-only | AC-DATA-03 |
| note §4 · Correlation ID & concurrency headers | AC-DATA-06, AC-DATA-07, AC-POL-08 |
| note §4 · Retry with exponential backoff & jitter | AC-DATA-08 |
| note §5 · ControlValueAccessor compliance | AC-POL-09, AC-A11Y-04, AC-A11Y-05 |
| note §6 · ngx-translate enforcement | AC-I18N-01 |
| note §6 · Translation usage & keys | AC-I18N-02 |
| note §7 · Semantic HTML & landmarks | AC-A11Y-01 |
| note §7 · Accessible names & form associations | AC-A11Y-04, AC-POL-06 |
| note §7 · Custom dropdowns & widgets ARIA | AC-A11Y-05, AC-A11Y-06, AC-POL-02 |
| note §7 · Live regions | AC-A11Y-08 |
| note §7 · Decorative assets & visually hidden text | AC-A11Y-03 |
| note §8 · Route-level code splitting | AC-ARCH-06 |
| note §8 · Deferrable views | AC-PERF-01 |
| note §8 · Zoneless & signal-driven | AC-ARCH-07 |
| note §8 · Virtual scrolling | AC-PERF-02, DEC-30 |
| note §8 · Stable tracking & lightweight rows | AC-PERF-03 |
| note §8 · Off-main-thread processing & input debouncing | AC-PERF-04, AC-DASH-12, DEC-30 |
| note §8 · Critical asset & image optimization | AC-PERF-05 |
| note §9 · Concise & scannable README | AC-DOC-04 |
| note §9 · Predictable section layout | AC-DOC-01 |
| note §9 · Requirements traceability table | AC-DOC-03 |
| notes.md code organisation §1 · Feature folders by page section | AC-ARCH-08, AC-ARCH-12, DEC-39 |
| notes.md code organisation §2 rule 1 · Page component lays out only | AC-ARCH-09 |
| notes.md code organisation §2 rules 2–3 · Section owns what only it uses; shared code moves up | AC-ARCH-10 |
| notes.md code organisation §2 rule 4 · No imports across sections | AC-ARCH-11 |
| notes.md code organisation §2 rule 5 · One folder per component | AC-ARCH-12 |
| notes.md code organisation §2 rule 6 · Constants and helpers beside the component | AC-CODE-05 |
| notes.md code organisation §2 rule 7 · Reusable UI in shared, core keeps only the shell | AC-ARCH-14 |
| notes.md code organisation §3 · Path aliases in tsconfig, used across areas | AC-ARCH-15, AC-ARCH-16, DEC-48 |
| notes.md code organisation §3 rule 4 · Lint fails on `../../../` | AC-ARCH-17 |
| notes.md code organisation §4 · Move the merged code in one Ticket; README Ticket after it | Flagged for /plan: moving the merged code |
| notes.md account management · Intro (replaces AC-DASH-19 and part of DEC-05, extends DEC-20; style like the policy form) | AC-MANAGE-01, AC-MANAGE-02, DEC-36, DEC-37 |
| notes.md account management §1 · Who sees what; guarded routes | AC-MANAGE-01, AC-MANAGE-03, AC-TEST-04 |
| notes.md account management §2 · Account form dialog and routes | AC-MANAGE-02, AC-MANAGE-04 |
| notes.md account management §2 · Reactive Form, custom selects, options from the API | AC-MANAGE-05, AC-MANAGE-06 |
| notes.md account management §2 · Async validator | AC-MANAGE-07 |
| notes.md account management §2 · Field messages | AC-MANAGE-08 |
| notes.md account management §2 · Save, add, edit, 409 and 412 | AC-MANAGE-09, AC-MANAGE-10, AC-MANAGE-11 |
| notes.md account management §3 · Delete confirmation and optimistic delete | AC-MANAGE-12, AC-MANAGE-13, AC-MANAGE-14 |
| notes.md account management §4 · Mock API: version, accountOptions, check-unique, POST, PUT, DELETE | Data contract; AC-MANAGE-18, DEC-38, DEC-40, DEC-41, DEC-51 |
| notes.md account management §4 · A new account's Account page loads | AC-MANAGE-15, AC-MANAGE-16 |
| notes.md account management §4 · openapi.yaml and regenerated client | AC-DATA-02, AC-DATA-03 |
| notes.md account management §5 · Text through ngx-translate; toasts and menus | AC-I18N-01, AC-A11Y-08, AC-A11Y-06 |
| notes.md account management §5 · Unit tests | AC-MANAGE-05, AC-MANAGE-07, AC-MANAGE-09, AC-MANAGE-11, AC-MANAGE-13, AC-MANAGE-01 |
| notes.md account management §5 · e2e as underwriter and as viewer | AC-TEST-03, AC-TEST-04 |
| notes.md account management §5 · File placement | AC-MANAGE-17, DEC-42 |
| notes.md layout defects · Exposure Distribution: flexible track, one-line ellipsis label, full text in the chart table, card fits content | AC-ACCT-24, AC-CHART-02, AC-ACCT-23, DEC-53 |
| notes.md layout defects · Policies table and every badge: icon centred in its badge | AC-UI-11, DEC-61 |
| notes.md layout defects · e2e check: no text or icon outside its card at 768, 1280, 1920 px | AC-TEST-05, DEC-52 |
| notes.md layout defects · e2e check: badge icon centre within 1 px | AC-TEST-06 |
| notes.md layout defects · Both checks in the shared page checks | AC-TEST-05, AC-TEST-06 |
| notes.md wide screens · Content column at most 1920 px, centred; header and nav bars full width; 2560 px e2e | AC-UI-12, DEC-60 |
| notes.md route transitions · View Transitions fade and upward slide, 150–300 ms | AC-UI-13, AC-UI-06 |
| notes.md route transitions · Header and nav don't animate; routed dialogs keep their own animation | AC-UI-14, DEC-58 |
| notes.md route transitions · Reduced motion skips; no View Transitions support switches without error | AC-UI-15, AC-UI-09 |
| notes.md route transitions · Unit and e2e tests | AC-UI-13, AC-UI-15 |
| notes.md readable code · Lint limits (max-lines, max-lines-per-function, complexity, max-depth, max-params) | AC-CODE-01, DEC-56 |
| notes.md readable code · no-nested-ternary, explicit return types | AC-CODE-02 |
| notes.md readable code · member-ordering | AC-CODE-03, DEC-54 |
| notes.md readable code · naming-convention | AC-CODE-04, DEC-55 |
| notes.md readable code · One class per file; utils, constants, models; nothing between functions | AC-CODE-05, DEC-59 |
| notes.md readable code · Split large stores by concern | AC-CODE-06 |
| notes.md readable code · One reactive style per flow | AC-CODE-07 |
| notes.md readable code · Names without abbreviations | AC-CODE-08 |
| notes.md readable code · Comments explain why; AC IDs in test names only | AC-CODE-09 |
| notes.md readable code · Review: blocking in the PR's own changes, a note elsewhere | AC-CODE-01 – AC-CODE-09, DEC-57 |
| notes.md readable code · Cleanup Ticket for merged code, before the README Ticket | Flagged for /plan: bringing the merged code within the readable-code rules |
| notes.md section overlap · Every Account page section as tall as its content; no section draws over another; sections below move down | AC-UI-16, DEC-62 |
| notes.md section overlap · Holds from 768 to 2560 px, iPad sizes in both orientations, long text and more rows | AC-UI-16, AC-TEST-07, AC-TEST-08, DEC-64, DEC-65 |
| notes.md section overlap · Design heights are only a minimum and stay the placeholder size | AC-UI-17, AC-PERF-06 |
| notes.md section overlap · At 1920 px the page still matches the design | AC-UI-17, AC-ACCT-23 |
| notes.md section overlap · Check the Dashboard and fix it the same way | AC-UI-16, AC-UI-17, AC-TEST-07, AC-DASH-21 |
| notes.md section overlap · Page check fails on overlapping sections at the listed sizes after deferred sections render | AC-TEST-07, DEC-63 |
| notes.md section overlap · Failure message names page, width and the two sections | AC-TEST-07 |
| notes.md section overlap · The card check doesn't catch this | AC-TEST-07, DEC-63 |
| notes.md PWA · Installable on desktop, Android and iPad; frame loads offline | AC-PWA-01 – AC-PWA-07 |
| notes.md PWA Installable · Manifest name, short name, start URL, display, colours, icons | AC-PWA-01, DEC-66 |
| notes.md PWA Installable · Icons from the app's logo | AC-PWA-02, DEC-72 |
| notes.md PWA Installable · Page title "Underwriting Workbench" | AC-PWA-03 |
| notes.md PWA Installable · Chrome and Edge "Install app"; iPad apple-touch-icon and iOS meta tags | AC-PWA-04, AC-PWA-05 |
| notes.md PWA Service worker · `@angular/service-worker`, production builds only | AC-PWA-06 |
| notes.md PWA Service worker · App frame cached, opens offline | AC-PWA-07 |
| notes.md PWA Data while offline · Network-first GET with short timeout, cached fallback | AC-PWA-08, DEC-69 |
| notes.md PWA Data while offline · Writes never cached or replayed | AC-PWA-09 |
| notes.md PWA Data while offline · Offline banner; write actions disabled with a tooltip; banner goes away online | AC-PWA-10, AC-PWA-11, DEC-67, DEC-68 |
| notes.md PWA Updates · "A new version is available" with Reload | AC-PWA-12, DEC-70 |
| notes.md PWA Nothing else changes · Online behaviour and look unchanged, 1920 px match | AC-PWA-13 |
| notes.md PWA Nothing else changes · Initial bundle grows by at most a few kB | AC-PERF-07, DEC-71 |
| notes.md PWA How to test it · e2e against a production build over HTTP | AC-TEST-09; Flagged for /plan: PWA build and test set-up |
| notes.md PWA How to test it · Manifest, registration, offline reload, blocked write, new-version prompt | AC-PWA-01, AC-PWA-06, AC-PWA-07, AC-PWA-08, AC-PWA-09, AC-PWA-10, AC-PWA-12 |
| notes.md PWA How to test it · Unit tests of the offline banner and update prompt | AC-PWA-10, AC-PWA-12 |
| notes.md PWA How to test it · CI runs these tests | AC-TEST-09 |
| notes.md loading skeletons · Clearly a placeholder, not an empty card | AC-UI-18, DEC-73 |
| notes.md loading skeletons · Tone from the design tokens that contrasts with card and page; no new raw colour | AC-UI-18, DEC-73 |
| notes.md loading skeletons · Rounded inner blocks following the section's layout: heading bar, text lines, rows | AC-UI-18, DEC-77 |
| notes.md loading skeletons · Shimmer left to right about every 1.5 s, or a stronger pulse | AC-UI-19, DEC-74 |
| notes.md loading skeletons · Reduced motion: still, but clearly visible | AC-UI-19, AC-UI-09 |
| notes.md loading skeletons · Keeps the section's final height | AC-UI-20 |
| notes.md loading skeletons · Keeps `role="status"`, `aria-busy="true"` and its translated label | AC-UI-20, AC-A11Y-08 |
| notes.md loading skeletons · Error and empty states unchanged | AC-UI-20 |
| notes.md loading skeletons · One shared skeleton in `data-state` on the Dashboard and the Account page | AC-UI-21, DEC-75, DEC-76 |
| notes.md loading skeletons How to test it · Unit test: inner blocks, height, ARIA, shimmer class off under reduced motion | AC-UI-18, AC-UI-19, AC-UI-20 |
| notes.md loading skeletons How to test it · e2e with a slowed API: every loading section's skeleton differs from the card background | AC-TEST-10, DEC-75; Flagged for /plan: skeleton e2e set-up |
| Designs · DASHBOARD.svg | D-DASH.header, D-DASH.nav, D-DASH.work-queue, D-DASH.portfolio-goals, D-DASH.quick-actions, D-DASH.market-intelligence, D-DASH.my-accounts; AC-DASH-21 |
| Designs · ACCOUNT GENERAL.svg | D-ACCT.* regions; AC-ACCT-23 |

## 10. Changelog

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-08 | First write-up from the Brief. |
| 0.2 | 2026-12-09 | Amended for the new Brief file `notes.md`. Code organisation: AC-ARCH-02 superseded by AC-ARCH-08, AC-ARCH-03 superseded by AC-ARCH-12; added AC-ARCH-09 – AC-ARCH-17, DEC-39, DEC-48. Account management: AC-DASH-19 superseded by AC-MANAGE-01; added AC-MANAGE-01 – AC-MANAGE-18, AC-TEST-03, AC-TEST-04; DEC-05 superseded by DEC-36, DEC-20 superseded by DEC-37; added DEC-38, DEC-40 – DEC-47, DEC-49, DEC-50, DEC-51 (from Q-09). Data contract: `accounts` gain `POST`, `PUT`, `DELETE` and `version`, and `ratedPremium` and `lossRatio` may be null; added `accounts (check)`, `accounts (write rules)`, `accounts (delete)` and `accountOptions`; `concurrency` covers `/accounts/:id`. Scope: new-account creation moved in scope; two Flagged for /plan lines. Domain terms: Role, Section, Account options. |
| 0.3 | 2026-12-09 | Amended for the new sections of `notes.md`. Layout defects: added AC-ACCT-24, AC-UI-11, AC-TEST-05, AC-TEST-06, DEC-52, DEC-53, DEC-61. Wide screens: added AC-UI-12, DEC-60. Route transitions: added AC-UI-13 – AC-UI-15, DEC-58 (AC-UI-06 unchanged, made concrete by them). Readable code: new area `CODE` with AC-CODE-01 – AC-CODE-09; AC-ARCH-04 and AC-ARCH-13 superseded by AC-CODE-05; added DEC-54 – DEC-57, DEC-59. Scope: one In scope line, two Flagged for /plan lines. Domain terms: Card, Badge, Content column, Page transition. |
| 0.4 | 2026-12-10 | Amended for the new sections of `notes.md`. Section overlap: added AC-UI-16, AC-UI-17, AC-TEST-07, AC-TEST-08; AC-PERF-01 superseded by AC-PERF-06 (the placeholder takes the section's design height, now a minimum); added DEC-62 – DEC-65. PWA: new area `PWA` with AC-PWA-01 – AC-PWA-13; added AC-PERF-07, AC-TEST-09; added DEC-66 – DEC-71, DEC-72 (from Q-10). Scope: two In scope lines, two Flagged for /plan lines. Domain terms: Section box, Offline, App frame. |
| 0.5 | 2026-12-10 | Amended for the new section of `notes.md`, loading skeletons: added AC-UI-18 – AC-UI-21, AC-TEST-10, DEC-73 – DEC-77 (AC-DATA-11, AC-A11Y-08 and AC-PERF-06 unchanged, made concrete by them; the Work Queue gains the skeleton AC-DATA-11 asks for). Scope: one In scope line, one Flagged for /plan line. Domain terms: Skeleton, Loading section. |
