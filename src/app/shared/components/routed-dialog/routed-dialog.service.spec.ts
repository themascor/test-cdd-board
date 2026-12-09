import { DIALOG_DATA } from '@angular/cdk/dialog';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Subject, of, throwError, type Observable } from 'rxjs';

import type { RoutedDialogContext, RoutedDialogTarget } from './models/routed-dialog.model';
import { provideRoutedDialog } from './routed-dialog.providers';

interface Note {
  readonly text: string;
}

interface NoteDialogData {
  readonly note: Note | null;
  readonly kind: string;
  readonly cancel: () => void;
  readonly save: () => Promise<void>;
}

@Component({
  selector: 'app-test-note-dialog',
  template: `<h2 id="note-title">{{ data.kind }}: {{ data.note?.text ?? labels.noNote }}</h2>
    <button type="button" (click)="data.cancel()">{{ labels.cancel }}</button>
    <button type="button" (click)="data.save()">{{ labels.save }}</button>`,
})
class NoteDialog {
  protected readonly data = inject<NoteDialogData>(DIALOG_DATA);
  protected readonly labels = { noNote: 'no note', cancel: 'Cancel', save: 'Save' };
}

@Component({ template: '' })
class Page {}

const TITLE_ID = 'note-title';

interface Setup {
  loadRecord?: (target: RoutedDialogTarget) => Observable<Note | null>;
  keepQueryParams?: boolean;
  work?: () => Promise<void>;
}

function setup(options: Setup = {}) {
  const contexts: RoutedDialogContext<Note>[] = [];
  TestBed.configureTestingModule({
    providers: [
      provideLocationMocks(),
      provideRouter([
        {
          path: 'notes',
          component: Page,
          providers: [
            provideRoutedDialog<Note, NoteDialogData>({
              dataKey: 'noteDialog',
              component: NoteDialog,
              titleId: TITLE_ID,
              loadRecord: options.loadRecord ?? (() => of(null)),
              backUrl: () => '/notes',
              keepQueryParams: options.keepQueryParams,
              dialogData: (context) => {
                contexts.push(context);
                return {
                  note: context.record,
                  kind: context.target.kind,
                  cancel: context.cancel,
                  save: () => context.whileSaving(options.work ?? (() => Promise.resolve())),
                };
              },
            }),
          ],
          children: [
            { path: 'new', data: { noteDialog: 'new' }, children: [] },
            { path: ':noteId/edit', data: { noteDialog: 'edit' }, children: [] },
          ],
        },
        { path: 'elsewhere', component: Page },
      ]),
    ],
  });
  const router = TestBed.inject(Router);
  // The router follows the browser's Back button, as it does once the app has started.
  router.setUpLocationChangeListener();
  return { contexts, router, location: TestBed.inject(Location) };
}

describe('provideRoutedDialog', () => {
  it('AC-POL-02 AC-MANAGE-02 opens the dialog component over the page while the router is at a route that names it', async () => {
    setup();
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/notes');
    expect(screen.queryByRole('dialog')).toBeNull();
    await harness.navigateByUrl('/notes/new');

    const dialog = await screen.findByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe(TITLE_ID);
    expect(screen.getByRole('heading', { name: 'new: no note' })).toBeTruthy();
  });

  it('AC-POL-02 AC-MANAGE-02 closes the dialog when the router leaves its route', async () => {
    setup();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/notes/new');
    await screen.findByRole('dialog');

    await harness.navigateByUrl('/elsewhere');

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('AC-POL-02 AC-MANAGE-02 hands the dialog the target, with the params of its route and the routes above', async () => {
    const { contexts } = setup({
      loadRecord: (target) => of({ text: target.params['noteId'] ?? '' }),
    });
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/notes/7/edit');

    await screen.findByRole('dialog');
    expect(contexts[0]?.target).toEqual({ kind: 'edit', params: { noteId: '7' } });
    expect(screen.getByRole('heading', { name: 'edit: 7' })).toBeTruthy();
  });

  it('AC-MANAGE-04 waits for the record to load before it opens the dialog', async () => {
    const record = new Subject<Note | null>();
    setup({ loadRecord: () => record });
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/notes/7/edit');
    expect(screen.queryByRole('dialog')).toBeNull();
    record.next({ text: 'loaded' });

    expect(await screen.findByRole('heading', { name: 'edit: loaded' })).toBeTruthy();
  });

  it('AC-MANAGE-04 goes back to the page, with no dialog, when the record cannot be loaded', async () => {
    const { router } = setup({ loadRecord: () => throwError(() => new Error('404')) });
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/notes/7/edit');

    await vi.waitFor(() => {
      expect(router.url).toBe('/notes');
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('AC-POL-02 AC-MANAGE-02 Cancel returns to the page by one step back when the dialog was opened from it', async () => {
    const { router, location } = setup();
    const back = vi.spyOn(location, 'back');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/notes');
    await harness.navigateByUrl('/notes/new');
    await screen.findByRole('dialog');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

    await vi.waitFor(() => {
      expect(router.url).toBe('/notes');
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(back).toHaveBeenCalledTimes(1);
    expect(location.path()).toBe('/notes');
  });

  it('AC-POL-02 AC-MANAGE-02 Cancel replaces the address with the page when the dialog was opened by its URL', async () => {
    const { router, location } = setup();
    const back = vi.spyOn(location, 'back');
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/elsewhere');
    await harness.navigateByUrl('/notes/new');
    await screen.findByRole('dialog');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

    await vi.waitFor(() => {
      expect(router.url).toBe('/notes');
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(back).not.toHaveBeenCalled();
  });

  it('AC-POL-02 AC-MANAGE-02 Escape goes back to the page and closes the dialog', async () => {
    const { router } = setup();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/notes/new');
    await screen.findByRole('dialog');

    await userEvent.setup().keyboard('{Escape}');

    await vi.waitFor(() => {
      expect(router.url).toBe('/notes');
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('AC-POL-02 AC-MANAGE-02 a click on the backdrop goes back to the page and closes the dialog', async () => {
    const { router } = setup();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/notes/new');
    await screen.findByRole('dialog');
    const backdrop = document.querySelector<HTMLElement>('.cdk-overlay-backdrop');

    backdrop?.click();

    await vi.waitFor(() => {
      expect(router.url).toBe('/notes');
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('AC-POL-07 AC-MANAGE-02 Escape and the backdrop wait while the dialog saves, and work again after', async () => {
    const answer = new Subject<void>();
    const { router } = setup({
      work: () => new Promise<void>((resolve) => answer.subscribe(resolve)),
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/notes/new');
    await screen.findByRole('dialog');
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.keyboard('{Escape}');
    document.querySelector<HTMLElement>('.cdk-overlay-backdrop')?.click();
    expect(router.url).toBe('/notes/new');
    answer.next();
    await vi.waitFor(() => {
      expect(screen.getByRole('dialog')).toBeTruthy();
    });
    await user.keyboard('{Escape}');

    await vi.waitFor(() => {
      expect(router.url).toBe('/notes');
    });
  });

  it('AC-MANAGE-02 keeps the query params of the address when going back, when the use asks for it', async () => {
    const { router } = setup({ keepQueryParams: true });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/elsewhere');
    await harness.navigateByUrl('/notes/new?page=2&q=nam');
    await screen.findByRole('dialog');

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

    await vi.waitFor(() => {
      expect(router.url).toBe('/notes?page=2&q=nam');
    });
  });
});
