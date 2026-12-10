import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { defer, NEVER, of, throwError, type Observable } from 'rxjs';

import { PoliciesService, RecommendationsService, type Recommendation } from '@api/index';
import { NetworkStatus } from '@core/network/network-status';
import { skeletonShapeOf } from '@features/account/data/skeleton-shape.fixture';
import { MARITIME_LOGISTICS } from '@features/account/data/account.fixture';
import { AccountStore } from '@features/account/state/account.store';
import { ROUTE_ACCOUNT } from '@features/account/state/account.tokens';
import { ToastService } from '@shared/components/toast/toast.service';
import { provideTestTranslations } from '@testing/index';

import { Recommendations } from './recommendations.component';

const DISCOUNT: Recommendation = {
  id: 7,
  accountId: 3,
  title: 'Offer 5% premium discount in exchange for 3-year commitment',
  detail: 'Historical win rate increases 24% with multi-year commitments.',
  status: 'open',
  version: 2,
};

const RISK_CONTROL: Recommendation = {
  id: 8,
  accountId: 3,
  title: 'Propose risk control services for cargo handling procedures',
  detail: 'Can potentially reduce loss ratio by 15-20%.',
  status: 'applied',
  version: 1,
};

interface Answers {
  list?: Observable<Recommendation[]>;
  patch?: Observable<Recommendation>;
}

async function renderRecommendations(answers: Answers = {}, startOnline = true) {
  const online = signal(startOnline);
  const patchRecommendation = vi.fn(() => answers.patch ?? NEVER);
  const view = await render(Recommendations, {
    providers: [
      provideTestTranslations(),
      { provide: NetworkStatus, useValue: { online: online.asReadonly() } },
      { provide: ROUTE_ACCOUNT, useValue: of(MARITIME_LOGISTICS) },
      { provide: PoliciesService, useValue: { listPolicies: () => of([]) } },
      {
        provide: RecommendationsService,
        useValue: {
          listRecommendations: () => answers.list ?? of([DISCOUNT, RISK_CONTROL]),
          patchRecommendation,
        },
      },
      AccountStore,
    ],
  });
  return {
    ...view,
    patchRecommendation,
    goOffline: () => {
      online.set(false);
      view.fixture.detectChanges();
    },
  };
}

describe('Recommendations', () => {
  it('AC-UI-21 AC-TEST-10 the loading Recommendations is a rows skeleton marked recommendations', async () => {
    const { container } = await renderRecommendations({ list: NEVER });

    expect(skeletonShapeOf(container, 'recommendations')).toBe('rows');
  });

  it('AC-ACCT-14 titles the section AI-Powered Recommendations', async () => {
    await renderRecommendations();

    expect(await screen.findByRole('heading', { name: 'AI-Powered Recommendations' })).toBeTruthy();
  });

  it('AC-ACCT-14 lists each recommendation with its title, its detail and an Apply button', async () => {
    await renderRecommendations();

    expect(await screen.findByText(DISCOUNT.title)).toBeTruthy();
    expect(screen.getByText(DISCOUNT.detail)).toBeTruthy();
    expect(screen.getByText(RISK_CONTROL.title)).toBeTruthy();
    const open = screen.getByRole('button', { name: `Apply: ${DISCOUNT.title}` });
    expect(open.textContent.trim()).toBe('Apply');
    expect(open.hasAttribute('disabled')).toBe(false);
  });

  it('AC-ACCT-14 shows a recommendation that is already applied as Applied, its button disabled', async () => {
    await renderRecommendations();

    const applied = await screen.findByRole('button', { name: 'Applied' });
    expect(applied.hasAttribute('disabled')).toBe(true);
  });

  it('AC-ACCT-14 shows Apply as Applied at once, before the server answers, and sends the change', async () => {
    const { patchRecommendation } = await renderRecommendations();

    await userEvent.click(await screen.findByRole('button', { name: `Apply: ${DISCOUNT.title}` }));

    expect(screen.getAllByRole('button', { name: 'Applied' })).toHaveLength(2);
    expect(patchRecommendation).toHaveBeenCalledTimes(1);
    expect(patchRecommendation).toHaveBeenCalledWith(7, { status: 'applied' }, 'body', {
      context: expect.anything() as unknown,
    });
  });

  it('AC-ACCT-14 puts Apply back and shows an error toast when the change fails', async () => {
    const failure = new HttpErrorResponse({ status: 500 });
    await renderRecommendations({ patch: throwError(() => failure) });

    await userEvent.click(await screen.findByRole('button', { name: `Apply: ${DISCOUNT.title}` }));

    const button = await screen.findByRole('button', { name: `Apply: ${DISCOUNT.title}` });
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(
      TestBed.inject(ToastService)
        .toasts()
        .map((toast) => toast.kind),
    ).toEqual(['error']);
  });

  it('AC-ACCT-14 says so when there are no recommendations', async () => {
    await renderRecommendations({ list: of([]) });

    expect(await screen.findByText('No recommendations right now.')).toBeTruthy();
  });

  it('AC-ACCT-14 shows a failed load with a Retry that asks again', async () => {
    let calls = 0;
    await renderRecommendations({
      list: defer(() => {
        calls++;
        return calls === 1 ? throwError(() => new Error('boom')) : of([DISCOUNT]);
      }),
    });

    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(await screen.findByText(DISCOUNT.title)).toBeTruthy();
    expect(calls).toBe(2);
  });

  describe('offline', () => {
    const applyButton = () => screen.getByRole('button', { name: `Apply: ${DISCOUNT.title}` });

    afterEach(() => {
      document.body.querySelector('.cdk-overlay-container')?.replaceChildren();
    });

    it('AC-PWA-11 offline Apply is aria-disabled and focusable, shows the tooltip and changes nothing', async () => {
      const { patchRecommendation } = await renderRecommendations({}, false);
      await screen.findByText(DISCOUNT.title);
      const button = applyButton();
      expect(button.getAttribute('aria-disabled')).toBe('true');
      expect(button.hasAttribute('disabled')).toBe(false);

      await userEvent.click(button);
      expect(patchRecommendation).not.toHaveBeenCalled();
      expect(button.textContent.trim()).toBe('Apply');

      button.focus();
      const tooltip = await screen.findByRole('tooltip');
      expect(tooltip.textContent.trim()).toBe("You're offline. Reconnect to make changes.");
      expect(button.getAttribute('aria-describedby')).toBe(tooltip.id);
    });

    it('AC-PWA-11 going offline disables Apply at once', async () => {
      const { goOffline } = await renderRecommendations();
      const button = await screen.findByRole('button', { name: `Apply: ${DISCOUNT.title}` });
      expect(button.getAttribute('aria-disabled')).toBeNull();

      goOffline();

      expect(button.getAttribute('aria-disabled')).toBe('true');
    });
  });
});
