import { Component } from '@angular/core';
import { render, screen, within } from '@testing-library/angular';
import { of } from 'rxjs';

import { IconFiles } from '../../../../shared/components/icon/icon-files.service';
import { provideTestTranslations } from '../../../../../testing';
import { ShellComponent } from './shell.component';

@Component({ template: '<h1 [textContent]="title"></h1>' })
class PageStub {
  protected readonly title = 'Page title';
}

async function renderShell() {
  const view = await render(ShellComponent, {
    routes: [{ path: 'page', component: PageStub }],
    providers: [
      { provide: IconFiles, useValue: { load: () => of('<svg></svg>') } },
      provideTestTranslations(),
    ],
  });
  await view.navigate('/page');
  return view;
}

describe('ShellComponent', () => {
  it('AC-A11Y-01 has a header, a nav and a main landmark, once each', async () => {
    await renderShell();
    expect(screen.getAllByRole('banner')).toHaveLength(1);
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });

  it('AC-A11Y-01 lays the landmarks out in order: header, nav, main', async () => {
    await renderShell();
    const header = screen.getByRole('banner');
    const nav = screen.getByRole('navigation');
    const main = screen.getByRole('main');
    const follows = (a: Node, b: Node): boolean =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(header, nav)).toBe(true);
    expect(follows(nav, main)).toBe(true);
  });

  it('AC-A11Y-01 shows the routed page inside main, with its own h1', async () => {
    await renderShell();
    const main = screen.getByRole('main');
    within(main).getByRole('heading', { level: 1, name: 'Page title' });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('AC-A11Y-01 leaves the toasts outside main, in their live region', async () => {
    await renderShell();
    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(screen.getByRole('main').contains(region)).toBe(false);
  });
});
