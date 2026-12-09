import type { Params, ParamMap } from '@angular/router';

import {
  ACCOUNT_SORT_FIELDS,
  APPETITE_FILTERS,
  EMPTY_QUERY,
  GROUP_BYS,
  STATUS_FILTERS,
  type AccountSort,
  type MyAccountsQuery,
  type SortOrder,
} from './models/my-accounts.model';

/** The query params that hold the My accounts state (AC-DASH-17). */
export const QUERY_PARAM_NAMES = [
  'q',
  'status',
  'appetite',
  'sort',
  'order',
  'group',
  'page',
] as const;

/** The value among `allowed` that `value` names, or `null`. */
function oneOf<T extends string>(allowed: readonly T[], value: string | null): T | null {
  return allowed.find((candidate) => candidate === value) ?? null;
}

/** The sort the `sort` and `order` params name; an `order` alone names none, a `sort` alone is ascending. */
function sortOf(params: ParamMap): AccountSort | null {
  const field = oneOf(ACCOUNT_SORT_FIELDS, params.get('sort'));
  if (!field) return null;
  const order: SortOrder = params.get('order') === 'desc' ? 'desc' : 'asc';
  return { field, order };
}

/** The page the `page` param names: a whole number from 1, or the first page. */
function pageOf(value: string | null): number {
  const page = Number(value);
  return Number.isInteger(page) && page >= EMPTY_QUERY.page ? page : EMPTY_QUERY.page;
}

/** The query the address holds; a param that can't be read counts as missing (AC-DASH-17). */
export function queryOfParams(params: ParamMap): MyAccountsQuery {
  return {
    q: (params.get('q') ?? '').trim(),
    status: oneOf(STATUS_FILTERS, params.get('status')),
    appetite: oneOf(APPETITE_FILTERS, params.get('appetite')),
    sort: sortOf(params),
    group: oneOf(GROUP_BYS, params.get('group')) ?? EMPTY_QUERY.group,
    page: pageOf(params.get('page')),
  };
}

/**
 * The query params that say a query: each is `null`, which removes it from the address, when the
 * query holds its default (AC-DASH-17).
 */
export function paramsOfQuery(query: MyAccountsQuery): Params {
  return {
    q: query.q === '' ? null : query.q,
    status: query.status,
    appetite: query.appetite,
    sort: query.sort?.field ?? null,
    order: query.sort?.order ?? null,
    group: query.group === EMPTY_QUERY.group ? null : query.group,
    page: query.page === EMPTY_QUERY.page ? null : String(query.page),
  };
}

/** Whether two sorts order the list the same way. */
export function sameSort(a: AccountSort | null, b: AccountSort | null): boolean {
  return a?.field === b?.field && a?.order === b?.order;
}

/** Whether two queries ask the same of the list. */
export function sameQuery(a: MyAccountsQuery, b: MyAccountsQuery): boolean {
  return (
    a.q === b.q &&
    a.status === b.status &&
    a.appetite === b.appetite &&
    sameSort(a.sort, b.sort) &&
    a.group === b.group &&
    a.page === b.page
  );
}
