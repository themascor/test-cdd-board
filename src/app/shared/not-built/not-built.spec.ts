import { TranslateService } from '@ngx-translate/core';
import { render, screen } from '@testing-library/angular';

import { provideTestTranslations } from '../../../testing';
import { NotBuilt } from './not-built';

describe('NotBuilt', () => {
  it('AC-I18N-02 renders the English heading from en.json and the feature name', async () => {
    await render(NotBuilt, {
      inputs: { feature: 'Dashboard' },
      providers: [provideTestTranslations()],
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Not built yet' })).toBeTruthy();
    expect(screen.getByText('Dashboard')).toBeTruthy();
  });

  it('AC-I18N-01 the heading follows the translation service, not a literal', async () => {
    const { fixture } = await render(NotBuilt, { providers: [provideTestTranslations()] });
    fixture.debugElement.injector
      .get(TranslateService)
      .set('common.notBuilt.title', 'Coming later');
    expect(await screen.findByRole('heading', { level: 1, name: 'Coming later' })).toBeTruthy();
  });
});
