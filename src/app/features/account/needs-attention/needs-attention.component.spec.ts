import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { BASE_PATH_DEFAULT, type AttentionItem } from '@api/index';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import { skeletonShapeOf } from '../data/skeleton-shape.fixture';
import { MARITIME_LOGISTICS } from '../data/account.fixture';
import { AccountStore } from '../state/account.store';
import { NeedsAttention } from './needs-attention.component';

const SURVEY: AttentionItem = {
  id: 1,
  accountId: 3,
  title: 'Marine Survey Required',
  detail: 'Scheduled for 06/12/2025',
  linkLabel: 'Review details',
};
const REPORT: AttentionItem = {
  id: 2,
  accountId: 3,
  title: 'Loss Control Complete',
  detail: 'Last inspection: 02/15/2025',
  linkLabel: 'View report',
};
const CLAIMS: AttentionItem = {
  id: 3,
  accountId: 3,
  title: 'Claims Review Required',
  detail: '3 open claims // $245,000 TTL',
  linkLabel: 'View claims',
};

async function renderPanel() {
  const view = await render(NeedsAttention, {
    providers: [
      provideTestTranslations(),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: BASE_PATH_DEFAULT, useValue: '/api' },
      { provide: AccountStore, useValue: { account: signal(MARITIME_LOGISTICS) } },
    ],
  });
  return { ...view, http: TestBed.inject(HttpTestingController) };
}

describe('NeedsAttention', () => {
  it("AC-ACCT-04 fetches the account's items with GET /attentionItems?accountId=", async () => {
    const { http } = await renderPanel();

    const request = http.expectOne('/api/attentionItems?accountId=3');

    expect(request.request.method).toBe('GET');
    request.flush([]);
  });

  it('AC-ACCT-04 lists each item with its title, detail line and link, under the heading "Needs Attention"', async () => {
    const { http } = await renderPanel();
    http.expectOne('/api/attentionItems?accountId=3').flush([SURVEY, REPORT, CLAIMS]);

    expect(await screen.findByRole('heading', { name: 'Needs Attention' })).toBeTruthy();
    const items = screen.getAllByRole('listitem');
    expect(items.map((item) => [...item.children].map((part) => part.textContent.trim()))).toEqual([
      ['Marine Survey Required', 'Scheduled for 06/12/2025', 'Review details →'],
      ['Loss Control Complete', 'Last inspection: 02/15/2025', 'View report →'],
      ['Claims Review Required', '3 open claims // $245,000 TTL', 'View claims →'],
    ]);
    expect(screen.getAllByRole('button').map((button) => button.textContent.trim())).toEqual([
      'Review details →',
      'View report →',
      'View claims →',
    ]);
  });

  it('AC-ACCT-04 pressing an item link shows the info toast "Not available in this demo"', async () => {
    const { http } = await renderPanel();
    http.expectOne('/api/attentionItems?accountId=3').flush([SURVEY]);

    await userEvent.click(await screen.findByRole('button', { name: /Review details/ }));

    expect(
      TestBed.inject(ToastService)
        .toasts()
        .map(({ messageKey, kind }) => ({ messageKey, kind })),
    ).toEqual([{ messageKey: 'common.toast.notAvailable', kind: 'info' }]);
  });

  it('AC-ACCT-04 shows a busy skeleton while the items load', async () => {
    await renderPanel();

    const skeleton = await screen.findByRole('status', { name: 'Loading' });
    expect(skeleton.getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('AC-UI-21 AC-TEST-10 the loading Needs Attention is a rows skeleton marked needs-attention', async () => {
    const { container } = await renderPanel();

    expect(skeletonShapeOf(container, 'needs-attention')).toBe('rows');
  });

  it('AC-ACCT-04 shows an error with Retry when the items fail, and a Retry fetches them again', async () => {
    const { http } = await renderPanel();
    http
      .expectOne('/api/attentionItems?accountId=3')
      .flush('boom', { status: 500, statusText: 'Server Error' });

    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    http.expectOne('/api/attentionItems?accountId=3').flush([SURVEY]);

    expect(await screen.findByText(SURVEY.title)).toBeTruthy();
  });

  it('AC-ACCT-04 says nothing needs attention when the account has no items', async () => {
    const { http } = await renderPanel();
    http.expectOne('/api/attentionItems?accountId=3').flush([]);

    expect(await screen.findByText('Nothing needs attention right now.')).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();
  });
});
