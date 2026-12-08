import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';

import { provideTestTranslations } from '../../../testing';
import { NotBuilt } from './not-built';

describe('NotBuilt', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [NotBuilt], providers: [provideTestTranslations()] });
  });

  it('AC-I18N-02 renders the English heading from en.json and the feature name', async () => {
    const fixture = TestBed.createComponent(NotBuilt);
    fixture.componentRef.setInput('feature', 'Dashboard');
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('h1')?.textContent).toBe('Not built yet');
    expect(host.querySelector('p')?.textContent).toBe('Dashboard');
  });

  it('AC-I18N-01 the heading follows the translation service, not a literal', async () => {
    const fixture = TestBed.createComponent(NotBuilt);
    TestBed.inject(TranslateService).set('common.notBuilt.title', 'Coming later');
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toBe(
      'Coming later',
    );
  });
});
