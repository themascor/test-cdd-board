import { TranslateService } from '@ngx-translate/core';
import { render, screen } from '@testing-library/angular';

import { provideTestTranslations } from '@testing/index';

import { NotBuilt } from './not-built.component';

describe('NotBuilt', () => {
  it('AC-I18N-02 renders the English heading from en.json and the feature name', async () => {
    await render(NotBuilt, {
      inputs: { feature: 'Dashboard' },
      providers: [provideTestTranslations()],
    });
    screen.getByRole('heading', { level: 1, name: 'Not built yet' });
    screen.getByText('Dashboard');
  });

  it('AC-I18N-01 the heading follows the translation service, not a literal', async () => {
    const { fixture } = await render(NotBuilt, { providers: [provideTestTranslations()] });
    fixture.debugElement.injector
      .get(TranslateService)
      .set('common.notBuilt.title', 'Coming later');
    await screen.findByRole('heading', { level: 1, name: 'Coming later' });
  });
});
