import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { NEVER, of } from 'rxjs';

import type { Session, WorkQueueItem, WorkQueueStatus } from '../../../../api/generated';
import { IconFiles } from '../../../../shared/components/icon/icon-files.service';
import { provideTestTranslations } from '../../../../../testing';
import { ReferenceDataService } from '../../../data/reference-data.service';
import { AppHeaderComponent } from './app-header.component';

@Component({ template: '' })
class BlankPage {}

const ARTHUR: Session = { id: 1, name: 'Arthur', initials: 'AR' };

function item(id: number, assigneeId: number, status: WorkQueueStatus): WorkQueueItem {
  return {
    id,
    type: 'Underwriter Referral',
    priority: 'High',
    account: 'NAMEX Tech Solutions',
    accountId: 1,
    line: 'Cyber Liability',
    originator: 'Sam Masters',
    status,
    created: '2025-04-16',
    due: '2025-04-23',
    assigneeId,
  };
}

/** Three of Arthur's items are open, one is done; two more belong to someone else. */
const QUEUE: readonly WorkQueueItem[] = [
  item(1, 1, 'New'),
  item(2, 1, 'Pending Review'),
  item(3, 1, 'New'),
  item(4, 1, 'Completed'),
  item(5, 2, 'New'),
  item(6, 2, 'Pending Review'),
];

interface HeaderData {
  session?: Session;
  queue?: readonly WorkQueueItem[];
}

async function renderHeader(url: string, { session = ARTHUR, queue = QUEUE }: HeaderData = {}) {
  const view = await render(AppHeaderComponent, {
    routes: [
      { path: 'dashboard', component: BlankPage },
      { path: 'accounts/:id', component: BlankPage },
    ],
    providers: [
      { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
      { provide: ReferenceDataService, useValue: { session$: of(session), workQueue$: of(queue) } },
      provideTestTranslations(),
    ],
  });
  await view.navigate(url);
  return view;
}

describe('AppHeaderComponent', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it("AC-SHELL-01 greets the session's name with the number of open tasks", async () => {
    await renderHeader('/dashboard');
    expect(await screen.findByText('Hi Arthur, welcome! You have 3 open tasks.')).toBeTruthy();
  });

  it("AC-SHELL-01 counts only the session's own items, whatever their status but Completed", async () => {
    await renderHeader('/dashboard', { session: { id: 2, name: 'Beth', initials: 'BE' } });
    expect(await screen.findByText('Hi Beth, welcome! You have 2 open tasks.')).toBeTruthy();
  });

  it('AC-SHELL-01 says 0 open tasks when none is assigned to the session', async () => {
    await renderHeader('/dashboard', { queue: [item(1, 2, 'New')] });
    expect(await screen.findByText('Hi Arthur, welcome! You have 0 open tasks.')).toBeTruthy();
  });

  it('AC-SHELL-01 shows no greeting while the work queue is still loading', async () => {
    const view = await render(AppHeaderComponent, {
      routes: [{ path: 'dashboard', component: BlankPage }],
      providers: [
        { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
        {
          provide: ReferenceDataService,
          useValue: { session$: of(ARTHUR), workQueue$: NEVER },
        },
        provideTestTranslations(),
      ],
    });
    await view.navigate('/dashboard');
    expect(screen.queryByText(/welcome/)).toBeNull();
  });

  it('AC-SHELL-01 AC-A11Y-01 AD-17 the greeting is the h1 on /dashboard', async () => {
    await renderHeader('/dashboard');
    const h1 = await screen.findByRole('heading', { level: 1 });
    expect(h1.textContent.trim()).toBe('Hi Arthur, welcome! You have 3 open tasks.');
  });

  it('AC-SHELL-01 AC-A11Y-01 AD-17 the greeting is a paragraph, not a heading, on the Account page', async () => {
    await renderHeader('/accounts/1');
    const greeting = await screen.findByText('Hi Arthur, welcome! You have 3 open tasks.');
    expect(greeting.tagName).toBe('P');
    expect(screen.queryAllByRole('heading')).toHaveLength(0);
  });

  it('AC-SHELL-01 AD-17 the greeting becomes the h1 when the person navigates to /dashboard', async () => {
    const { navigate } = await renderHeader('/accounts/1');
    await screen.findByText(/welcome/);
    expect(screen.queryAllByRole('heading')).toHaveLength(0);
    await navigate('/dashboard');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it("AC-SHELL-03 shows the session's initials on the avatar button", async () => {
    await renderHeader('/dashboard');
    expect(await screen.findByRole('button', { name: 'AR, account menu' })).toBeTruthy();
  });

  describe('search', () => {
    it('AC-SHELL-02 AC-A11Y-04 is a text field named Search', async () => {
      await renderHeader('/dashboard');
      const field = screen.getByRole('searchbox', { name: 'Search' });
      expect(field.getAttribute('placeholder')).toBe('Search');
    });

    it('AC-SHELL-02 DEC-07 Enter goes to /dashboard with the trimmed term as q', async () => {
      const { fixture } = await renderHeader('/accounts/1');
      await userEvent.type(screen.getByRole('searchbox'), '  NAMEX Tech  {Enter}');
      await fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe('/dashboard?q=NAMEX%20Tech');
    });

    it('AC-SHELL-02 does not navigate before Enter is pressed', async () => {
      await renderHeader('/accounts/1');
      await userEvent.type(screen.getByRole('searchbox'), 'NAMEX');
      expect(TestBed.inject(Router).url).toBe('/accounts/1');
    });

    it('AC-SHELL-02 an empty term goes to /dashboard with no q', async () => {
      const { fixture } = await renderHeader('/dashboard?q=old');
      await userEvent.type(screen.getByRole('searchbox'), '   {Enter}');
      await fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe('/dashboard');
    });
  });
});
