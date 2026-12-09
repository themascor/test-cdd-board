import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { BASE_PATH_DEFAULT, type Message } from '@api/index';

import { MARITIME_LOGISTICS } from '../../data/account.fixture';
import { AccountStore } from '../../state/account.store';
import { MessagesStore } from './messages.store';

function message(id: number, status: Message['status'], sentAt: string): Message {
  return {
    id,
    accountId: 3,
    subject: `Subject ${String(id)}`,
    sender: 'Michael Roberts',
    sentAt,
    body: 'Hello Arthur',
    status,
    attachments: [],
    version: 1,
  };
}

const NEW_LATE = message(1, 'new', '2025-04-05T15:30:00Z');
const NEW_EARLY = message(2, 'new', '2025-04-05T10:10:00Z');
const RESPONDED = message(3, 'responded', '2025-03-25T13:45:00Z');
const READ = message(4, 'read', '2025-02-28T09:05:00Z');
const ALL = [NEW_LATE, NEW_EARLY, RESPONDED, READ];

/** Lets the resource take in a response that was just flushed. */
async function settle(): Promise<void> {
  await TestBed.inject(ApplicationRef).whenStable();
}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: AccountStore, useValue: { account: signal(MARITIME_LOGISTICS) } },
      MessagesStore,
    ],
  });
  return { store: TestBed.inject(MessagesStore), http: TestBed.inject(HttpTestingController) };
}

/** The query params of a request to the messages, as one object. */
function params(url: { params: { keys(): string[]; get(key: string): string | null } }) {
  return Object.fromEntries(url.params.keys().map((key) => [key, url.params.get(key)]));
}

describe('MessagesStore', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  it("AC-ACCT-15 loads the account's messages newest first", async () => {
    const { store, http } = setup();
    TestBed.tick();

    expect(store.loading()).toBe(true);
    const request = http.expectOne((r) => r.url === '/api/messages');
    expect(params(request.request)).toEqual({ accountId: '3', _sort: 'sentAt', _order: 'desc' });
    request.flush(ALL);
    await settle();

    expect(store.loading()).toBe(false);
    expect(store.hasLoaded()).toBe(true);
    expect(store.messages().map((m) => m.id)).toEqual([1, 2, 3, 4]);
  });

  it('AC-ACCT-15 reports a failed load, and a reload asks again', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http
      .expectOne((r) => r.url === '/api/messages')
      .flush('boom', { status: 500, statusText: 'Server Error' });
    await settle();

    expect(store.failed()).toBe(true);
    expect(store.hasLoaded()).toBe(true);

    store.reload();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/messages').flush(ALL);
    await settle();

    expect(store.failed()).toBe(false);
    expect(store.messages()).toHaveLength(4);
  });

  it('AC-ACCT-16 refetches with q when the search term changes', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/messages').flush(ALL);
    await settle();

    store.setSearch('workers');
    TestBed.tick();
    const request = http.expectOne((r) => r.url === '/api/messages');
    expect(params(request.request)).toEqual({
      accountId: '3',
      q: 'workers',
      _sort: 'sentAt',
      _order: 'desc',
    });
    request.flush([NEW_EARLY]);
    await settle();

    expect(store.messages().map((m) => m.id)).toEqual([2]);
  });

  it('AC-ACCT-16 refetches with status when the filter changes, and leaves status out for All', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/messages').flush(ALL);
    await settle();

    store.setStatus('responded');
    TestBed.tick();
    const filtered = http.expectOne((r) => r.url === '/api/messages');
    expect(params(filtered.request)['status']).toBe('responded');
    filtered.flush([RESPONDED]);
    await settle();

    store.setStatus(null);
    TestBed.tick();
    const all = http.expectOne((r) => r.url === '/api/messages');
    expect(params(all.request)).not.toHaveProperty('status');
    all.flush(ALL);
  });

  it('AC-ACCT-16 keeps the previous rows while the next query loads, and shows only the latest response', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/messages').flush(ALL);
    await settle();

    store.setSearch('a');
    TestBed.tick();
    const first = http.expectOne((r) => r.url === '/api/messages');
    expect(store.loading()).toBe(true);
    expect(store.messages()).toHaveLength(4);

    store.setSearch('ab');
    TestBed.tick();
    const second = http.expectOne((r) => r.url === '/api/messages');
    expect(first.cancelled).toBe(true);
    second.flush([NEW_LATE]);
    await settle();

    expect(store.messages().map((m) => m.id)).toEqual([1]);
  });

  it('AC-ACCT-16 gives one headingless group when the messages are not grouped', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/messages').flush(ALL);
    await settle();

    expect(store.groups()).toEqual([{ id: 'all', status: null, headingKey: null, messages: ALL }]);
  });

  it('AC-ACCT-16 groups by status, New then Responded then Read, keeping the newest-first order within a group, without refetching', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/messages').flush([RESPONDED, NEW_LATE, READ, NEW_EARLY]);
    await settle();

    store.setGrouping('status');
    TestBed.tick();

    http.expectNone((r) => r.url === '/api/messages');
    expect(store.groups().map((g) => [g.status, g.messages.map((m) => m.id)])).toEqual([
      ['new', [1, 2]],
      ['responded', [3]],
      ['read', [4]],
    ]);
    expect(store.groups().map((g) => g.headingKey)).toEqual([
      'account.communication.groups.new',
      'account.communication.groups.responded',
      'account.communication.groups.read',
    ]);
  });

  it('AC-ACCT-16 leaves out a status group that has no messages', async () => {
    const { store, http } = setup();
    TestBed.tick();
    http.expectOne((r) => r.url === '/api/messages').flush([NEW_LATE, READ]);
    await settle();

    store.setGrouping('status');

    expect(store.groups().map((g) => g.status)).toEqual(['new', 'read']);
  });
});
