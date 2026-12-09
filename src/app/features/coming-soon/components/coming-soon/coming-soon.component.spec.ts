import { render, screen } from '@testing-library/angular';

import { provideTestTranslations } from '../../../../../testing';
import { ComingSoonComponent } from './coming-soon.component';

describe('ComingSoonComponent', () => {
  it.each([
    ['brokers', 'Brokers'],
    ['submissions', 'Submissions'],
    ['organizations', 'Organizations'],
    ['goalsRules', 'Goals & Rules'],
    ['admin', 'Admin'],
  ])('AC-SHELL-06 AC-A11Y-01 names the %s section as its only h1', async (section, name) => {
    await render(ComingSoonComponent, {
      inputs: { section },
      providers: [provideTestTranslations()],
    });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    screen.getByRole('heading', { level: 1, name });
  });

  it('AC-SHELL-06 says the section is coming soon', async () => {
    await render(ComingSoonComponent, {
      inputs: { section: 'admin' },
      providers: [provideTestTranslations()],
    });
    screen.getByText('Coming soon');
  });
});
