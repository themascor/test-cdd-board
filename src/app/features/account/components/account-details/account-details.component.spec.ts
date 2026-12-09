import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { render, screen, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { of } from 'rxjs';

import { provideTestTranslations } from '../../../../../testing';
import {
  PoliciesService,
  RecommendationsService,
  WinnabilityScoresService,
  WinnabilityService,
  type Winnability,
} from '../../../../api/generated';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { MARITIME_LOGISTICS } from '../../data/account.fixture';
import { AccountStore } from '../../state/account.store';
import { AccountDetails } from './account-details.component';

const WINNABILITY: Winnability = {
  id: 3,
  score: 82,
  level: 'Very Strong',
  position: { yourScore: 82, marketAvg: 68, topCompetitor: 88 },
  increasing: [{ factor: 'Brokers relationship', impact: 28 }],
  decreasing: [{ factor: 'Premium pricing', impact: -24 }],
};

const NOT_AVAILABLE = 'common.toast.notAvailable';

const OTHER_TABS = [
  'Exposure Review & Suggested Coverage',
  'Portfolio Strategy Alignment',
  'Broker Analytics',
  'RISK ASSESSMENT',
  'DOCUMENTS AND COMPLIANCE',
];

async function renderDetails() {
  const view = await render(AccountDetails, {
    providers: [
      provideTestTranslations(),
      { provide: ActivatedRoute, useValue: { data: of({ account: MARITIME_LOGISTICS }) } },
      { provide: PoliciesService, useValue: { listPolicies: () => of([]) } },
      { provide: WinnabilityService, useValue: { getWinnability: () => of(WINNABILITY) } },
      { provide: WinnabilityScoresService, useValue: { listWinnabilityScores: () => of([]) } },
      {
        provide: RecommendationsService,
        useValue: {
          listRecommendations: () =>
            of([
              {
                id: 7,
                accountId: 3,
                title: 'Offer 5% premium discount',
                detail: 'Historical win rate increases 24%.',
                status: 'open',
                version: 1,
              },
            ]),
        },
      },
      AccountStore,
    ],
  });
  await screen.findByRole('tabpanel');
  return view;
}

/** The text of every tab, in order, with the count after its name. */
function tabTexts(): string[] {
  return screen.getAllByRole('tab').map((tab) => tab.textContent.replace(/\s+/g, ' ').trim());
}

/** The tab whose text starts with `name`. */
function tab(name: string): HTMLElement {
  return screen.getByRole('tab', { name: new RegExp(`^${name.replace(/[&]/g, '\\$&')}`) });
}

/** The `keyCode` the CDK key manager reads; user-event's `{ArrowDown}` leaves it 0, a browser doesn't. */
const KEY_CODES: Record<string, number> = { ArrowUp: 38, ArrowDown: 40, Home: 36, End: 35 };

/** Presses a navigation key on the focused element, as a browser reports it, and renders the result. */
function press(...keys: string[]): void {
  for (const key of keys) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    Object.defineProperty(event, 'keyCode', { value: KEY_CODES[key] ?? 0 });
    document.activeElement?.dispatchEvent(event);
  }
  TestBed.tick();
}

/** The keys of the toasts on screen. */
function toastKeys(): string[] {
  return TestBed.inject(ToastService)
    .toasts()
    .map((toast) => `${toast.kind}:${toast.messageKey}`);
}

describe('AccountDetails, the Winnability panel', () => {
  it('AC-ACCT-13 AC-ACCT-14 shows the summary, then the factors, then the recommendations', async () => {
    await renderDetails();

    const panel = screen.getByRole('tabpanel');
    const titles = (await within(panel).findAllByRole('heading', { level: 3 })).map((heading) =>
      heading.textContent.trim(),
    );
    expect(titles).toEqual([
      'Overall Score',
      'Historical trend',
      'Position',
      'Increasing Winnability',
      'Decreasing Winnability',
      'AI-Powered Recommendations',
    ]);
  });
});

describe('AccountDetails, the side navigation', () => {
  it('AC-ACCT-11 titles the section Account Details, as a section heading', async () => {
    await renderDetails();

    expect(screen.getByRole('heading', { level: 2, name: 'Account Details' })).toBeTruthy();
  });

  it('AC-ACCT-11 DEC-21 lists DECISION SUPPORT (4) over its four items, then RISK ASSESSMENT (6) and DOCUMENTS AND COMPLIANCE (2)', async () => {
    await renderDetails();

    expect(tabTexts()).toEqual([
      'DECISION SUPPORT 4',
      'Winnability',
      'Exposure Review & Suggested Coverage',
      'Portfolio Strategy Alignment',
      'Broker Analytics',
      'RISK ASSESSMENT 6',
      'DOCUMENTS AND COMPLIANCE 2',
    ]);
  });

  it('AC-ACCT-11 shows DECISION SUPPORT expanded and the other two sections collapsed', async () => {
    await renderDetails();

    expect(tab('DECISION SUPPORT').getAttribute('aria-expanded')).toBe('true');
    expect(tab('RISK ASSESSMENT').getAttribute('aria-expanded')).toBe('false');
    expect(tab('DOCUMENTS AND COMPLIANCE').getAttribute('aria-expanded')).toBe('false');
  });

  it('AC-ACCT-11 selects Winnability and no other entry', async () => {
    await renderDetails();

    const selected = screen
      .getAllByRole('tab')
      .filter((entry) => entry.getAttribute('aria-selected') === 'true')
      .map((entry) => entry.textContent.trim());
    expect(selected).toEqual(['Winnability']);
  });

  it.each(OTHER_TABS)(
    'AC-ACCT-11 DEC-05 %s shows the info toast and selects nothing new',
    async (name) => {
      await renderDetails();

      await userEvent.click(tab(name));

      expect(toastKeys()).toEqual([`info:${NOT_AVAILABLE}`]);
      expect(tab('Winnability').getAttribute('aria-selected')).toBe('true');
      expect(tab(name).getAttribute('aria-selected')).toBe('false');
    },
  );

  it('AC-ACCT-11 DECISION SUPPORT shows the info toast too: it opens no panel', async () => {
    await renderDetails();

    await userEvent.click(tab('DECISION SUPPORT'));

    expect(toastKeys()).toEqual([`info:${NOT_AVAILABLE}`]);
  });

  it('AC-ACCT-11 Winnability, the selected entry, shows no toast', async () => {
    await renderDetails();

    await userEvent.click(tab('Winnability'));

    expect(toastKeys()).toEqual([]);
  });
});

describe('AccountDetails, the tablist', () => {
  it('AC-A11Y-07 is a vertical tablist of tabs with one tabpanel', async () => {
    await renderDetails();
    const tablist = screen.getByRole('tablist');

    expect(tablist.getAttribute('aria-orientation')).toBe('vertical');
    expect(within(tablist).getAllByRole('tab')).toHaveLength(7);
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
  });

  it('AC-A11Y-07 AD-16 labels the Winnability panel by its tab, with the id "winnability" and tabindex -1', async () => {
    await renderDetails();
    const panel = screen.getByRole('tabpanel');
    const winnability = tab('Winnability');

    expect(panel.id).toBe('winnability');
    expect(panel.getAttribute('tabindex')).toBe('-1');
    expect(winnability.getAttribute('aria-controls')).toBe('winnability');
    expect(panel.getAttribute('aria-labelledby')).toBe(winnability.id);
    expect(screen.getByRole('tabpanel', { name: 'Winnability' })).toBe(panel);
  });

  it('AD-16 lets "See all factors" focus the panel: it takes focus from a script', async () => {
    await renderDetails();
    const panel = screen.getByRole('tabpanel');

    panel.focus();

    expect(document.activeElement).toBe(panel);
  });

  it('AC-A11Y-07 puts only the selected tab in the Tab order (roving tabindex)', async () => {
    await renderDetails();

    const tabindexes = screen.getAllByRole('tab').map((entry) => entry.getAttribute('tabindex'));
    expect(tabindexes).toEqual(['-1', '0', '-1', '-1', '-1', '-1', '-1']);
  });

  it('AC-A11Y-07 ArrowDown and ArrowUp move focus to the next and previous tab, and the Tab stop follows', async () => {
    await renderDetails();
    tab('Winnability').focus();

    press('ArrowDown');
    expect(document.activeElement).toBe(tab('Exposure Review'));
    expect(tab('Exposure Review').getAttribute('tabindex')).toBe('0');
    expect(tab('Winnability').getAttribute('tabindex')).toBe('-1');

    press('ArrowUp', 'ArrowUp');
    expect(document.activeElement).toBe(tab('DECISION SUPPORT'));
  });

  it('AC-A11Y-07 the arrows wrap from the last tab to the first and back', async () => {
    await renderDetails();
    tab('DOCUMENTS AND COMPLIANCE').focus();

    press('ArrowDown');
    expect(document.activeElement).toBe(tab('DECISION SUPPORT'));

    press('ArrowUp');
    expect(document.activeElement).toBe(tab('DOCUMENTS AND COMPLIANCE'));
  });

  it('AC-A11Y-07 Home and End move focus to the first and last tab', async () => {
    await renderDetails();
    tab('Winnability').focus();

    press('End');
    expect(document.activeElement).toBe(tab('DOCUMENTS AND COMPLIANCE'));

    press('Home');
    expect(document.activeElement).toBe(tab('DECISION SUPPORT'));
  });

  it('AC-A11Y-07 moving focus selects nothing and shows no toast; Enter on the focused tab does', async () => {
    await renderDetails();
    tab('Winnability').focus();

    press('ArrowDown', 'ArrowDown');
    expect(toastKeys()).toEqual([]);
    expect(tab('Winnability').getAttribute('aria-selected')).toBe('true');

    await userEvent.keyboard('{Enter}');
    expect(toastKeys()).toEqual([`info:${NOT_AVAILABLE}`]);
  });

  it('AC-A11Y-07 a click on a tab makes it the Tab stop', async () => {
    await renderDetails();

    await userEvent.click(tab('Broker Analytics'));

    expect(tab('Broker Analytics').getAttribute('tabindex')).toBe('0');
    expect(tab('Winnability').getAttribute('tabindex')).toBe('-1');
  });
});

describe('AccountDetails, the Winnability panel', () => {
  it('AC-ACCT-12 holds the winnability summary', async () => {
    await renderDetails();
    const panel = screen.getByRole('tabpanel');

    expect(
      await within(panel).findByRole('heading', { level: 2, name: 'Winnability' }),
    ).toBeTruthy();
    expect(within(panel).getByText('Overall Score')).toBeTruthy();
  });
});
