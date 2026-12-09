import { HttpErrorResponse } from '@angular/common/http';

import type { Account } from '@api/index';

import type {
  AccountGroup,
  GroupBy,
  MyAccountsPageState,
  MyAccountsProgress,
  MyAccountsRequest,
} from '../models/my-accounts.model';
import {
  GROUP_ORDERS,
  HTTP_BAD_REQUEST,
  HTTP_CONFLICT,
  HTTP_PRECONDITION_FAILED,
} from './my-accounts.store.constants';
import { sameSort } from '../my-accounts-query-params.utils';
import type { AccountSaveOutcome } from './models/account-save.model';

/** Whether two requests ask the Mock API the same (the grouping is done in the client). */
export function sameRequest(
  a: MyAccountsRequest & { attempt: number },
  b: MyAccountsRequest & { attempt: number },
): boolean {
  return (
    a.q === b.q &&
    a.status === b.status &&
    a.appetite === b.appetite &&
    sameSort(a.sort, b.sort) &&
    a.page === b.page &&
    a.attempt === b.attempt
  );
}

/**
 * Where the pipeline stands once `progress` arrives: it keeps the previous query's rows while the
 * next one loads, and a failure empties them.
 */
export function nextPageState(
  previous: MyAccountsPageState,
  progress: MyAccountsProgress,
): MyAccountsPageState {
  return {
    progress: progress.kind,
    loaded: previous.loaded || progress.kind !== 'loading',
    rows: rowsAfter(previous, progress),
    total: totalAfter(previous, progress),
  };
}

/**
 * Puts the rows under their status or appetite, keeping their order within a group. The groups
 * come in the filters' order, with a value the filters don't know after them; empty groups are
 * left out (AC-DASH-15).
 */
export function groupAccounts(accounts: readonly Account[], by: GroupBy): readonly AccountGroup[] {
  if (accounts.length === 0) return [];
  if (by === 'none') return [{ value: null, accounts }];
  const byValue = new Map<string, Account[]>(GROUP_ORDERS[by].map((value) => [value, []]));
  for (const account of accounts) {
    const value = account[by];
    const members = byValue.get(value);
    if (members) members.push(account);
    else byValue.set(value, [account]);
  }
  return [...byValue]
    .filter(([, members]) => members.length > 0)
    .map(([value, members]) => ({ value, accounts: members }));
}

/** What a failed save was: the status says whether the form can mark something (AC-MANAGE-09). */
export function saveOutcomeOf(error: unknown): AccountSaveOutcome {
  if (!(error instanceof HttpErrorResponse)) return { kind: 'failed' };
  if (error.status === HTTP_CONFLICT) return { kind: 'numberTaken' };
  if (error.status === HTTP_PRECONDITION_FAILED) return { kind: 'changedElsewhere' };
  const fields = error.status === HTTP_BAD_REQUEST ? refusedFieldsOf(error.error) : null;
  return fields ? { kind: 'invalid', fields } : { kind: 'failed' };
}

function rowsAfter(
  previous: MyAccountsPageState,
  progress: MyAccountsProgress,
): readonly Account[] {
  if (progress.kind === 'loaded') return progress.accounts;
  return progress.kind === 'failed' ? [] : previous.rows;
}

function totalAfter(previous: MyAccountsPageState, progress: MyAccountsProgress): number {
  if (progress.kind === 'loaded') return progress.total;
  return progress.kind === 'failed' ? 0 : previous.total;
}

/** The message the server gave for each field of a 400, or `null` when it gave none. */
function refusedFieldsOf(body: unknown): Readonly<Record<string, string>> | null {
  if (typeof body !== 'object' || body === null || !('fields' in body)) return null;
  const { fields } = body;
  if (typeof fields !== 'object' || fields === null) return null;
  return Object.fromEntries(
    Object.entries(fields).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}
