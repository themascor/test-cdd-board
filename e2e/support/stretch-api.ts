// Stretched API responses for the section-overlap check under load (AC-TEST-08, DEC-64, AD-39).

import { type Page, type Route } from '@playwright/test';

type Row = Record<string, unknown>;

/** How many times as long each top-level list becomes. */
const LIST_FACTOR = 3;

/** How many times each named text field is repeated. */
const TEXT_FACTOR = 4;

/** The text fields the pages show as names, titles, subjects, bodies and descriptions. */
const TEXT_FIELDS: readonly string[] = [
  'name',
  'title',
  'subject',
  'body',
  'description',
  'detail',
];

/** A copy's numeric `id` is the original's plus this many times its copy number: no two rows share one. */
const ID_STRIDE = 1_000_000;

/** The headers that describe the body Mock API sent, which the stretched body replaces. */
const BODY_HEADERS = ['content-length', 'content-encoding', 'transfer-encoding'];

/**
 * Routes `/api/**` through the real Mock API and stretches what comes back: each top-level list
 * three times as long, each copy with a fresh unique `id`, its named text fields four times as
 * long, and `X-Total-Count` to match. Every request other than a `GET` with a JSON body passes
 * through unchanged.
 *
 * Limits: only the top-level lists of a response are tripled, not the lists inside each row of a
 * list response (an account's `compliance`, a message's `attachments`), and a paged response keeps
 * its original `Link` header while it returns three times `_limit` rows. A Ticket whose page shows
 * such a nested list from a list endpoint extends this helper.
 */
export async function stretchApi(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      try {
        await stretchRoute(route);
      } catch (error) {
        // A request still in flight when the page closes has no one left to answer.
        if (!page.isClosed()) throw error;
      }
    },
  );
}

async function stretchRoute(route: Route): Promise<void> {
  if (route.request().method() !== 'GET') {
    await route.continue();
    return;
  }
  const response = await route.fetch();
  if (!(response.headers()['content-type'] ?? '').includes('json')) {
    await route.fulfill({ response });
    return;
  }
  const original: unknown = await response.json();
  const headers = Object.fromEntries(
    Object.entries(response.headers()).filter(([name]) => !BODY_HEADERS.includes(name)),
  );
  const json = stretchBody(original);
  const total = Array.isArray(json) ? totalCount(headers['x-total-count'], json.length) : undefined;
  await route.fulfill({
    response,
    json,
    headers: total === undefined ? headers : { ...headers, 'x-total-count': total },
  });
}

/** The stretched `X-Total-Count`: the paged total times the list factor, else the stretched length. */
function totalCount(original: string | undefined, rows: number): string {
  return String(original === undefined ? rows : Number(original) * LIST_FACTOR);
}

/** A list, or a record with lists in it, stretched; any other JSON as it came. */
function stretchBody(body: unknown): unknown {
  if (Array.isArray(body)) return stretchList(body);
  if (!isRow(body)) return body;
  const record = stretchText(body);
  for (const [key, value] of Object.entries(record)) {
    if (Array.isArray(value)) record[key] = stretchList(value);
  }
  return record;
}

/** Each row of a list of rows three times over; other lists (of strings, say) stay as they are. */
function stretchList(list: unknown[]): unknown[] {
  if (list.length === 0 || !list.every(isRow)) return list;
  return Array.from({ length: LIST_FACTOR }, (_, copy) =>
    list.map((row) => stretchText({ ...withFreshId(row, copy) })),
  ).flat();
}

function withFreshId(row: Row, copy: number): Row {
  const id = row['id'];
  if (copy === 0) return row;
  if (typeof id === 'number') return { ...row, id: id + copy * ID_STRIDE };
  if (typeof id === 'string') return { ...row, id: `${id}-copy${String(copy)}` };
  return row;
}

/** `row` with each of its named text fields repeated. */
function stretchText(row: Row): Row {
  const stretched = { ...row };
  for (const field of TEXT_FIELDS) {
    const text = stretched[field];
    if (typeof text === 'string') stretched[field] = Array(TEXT_FACTOR).fill(text).join(' ');
  }
  return stretched;
}

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
