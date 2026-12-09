import { FormsModule } from '@angular/forms';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '../../../../testing';
import { SelectComponent } from '../select/select.component';
import { ListToolbar } from './list-toolbar.component';

const DEBOUNCE_MS = 300;

async function renderToolbar() {
  const search = vi.fn();
  await render(`<app-list-toolbar (termChanged)="search($event)" />`, {
    imports: [ListToolbar],
    providers: [provideTestTranslations()],
    componentProperties: { search },
  });
  const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  return { search, user };
}

describe('ListToolbar search', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC-DASH-12 emits the trimmed term 300 ms after the last keystroke, and only once', async () => {
    const { search, user } = await renderToolbar();
    const field = screen.getByRole('searchbox', { name: 'Search' });

    await user.type(field, '  nam');
    vi.advanceTimersByTime(DEBOUNCE_MS - 1);
    expect(search).not.toHaveBeenCalled();

    await user.type(field, 'ex  ');
    vi.advanceTimersByTime(DEBOUNCE_MS - 1);
    expect(search).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(search).toHaveBeenCalledTimes(1);
    expect(search).toHaveBeenCalledWith('namex');
  });

  it('AC-DASH-12 emits an empty term when the field is cleared, and nothing when only spaces change', async () => {
    const { search, user } = await renderToolbar();
    const field = screen.getByRole('searchbox', { name: 'Search' });

    await user.type(field, 'abc');
    vi.advanceTimersByTime(DEBOUNCE_MS);
    await user.type(field, '  ');
    vi.advanceTimersByTime(DEBOUNCE_MS);
    expect(search).toHaveBeenCalledTimes(1);

    await user.clear(field);
    vi.advanceTimersByTime(DEBOUNCE_MS);
    expect(search).toHaveBeenCalledTimes(2);
    expect(search).toHaveBeenLastCalledWith('');
  });
});

const STATUS_OPTIONS = [
  { value: null, label: 'All' },
  { value: 'Active', label: 'Active' },
  { value: 'Under review', label: 'Under review' },
];

async function renderWithFilters(showFilter = true) {
  const chosen = vi.fn();
  await render(
    `<app-list-toolbar [showFilter]="showFilter">
       <div toolbarFilters>
         <span id="status-label">Status</span>
         <app-select labelledBy="status-label" [options]="options" ngModel (ngModelChange)="chosen($event)" />
       </div>
     </app-list-toolbar>`,
    {
      imports: [ListToolbar, SelectComponent, FormsModule],
      providers: [provideTestTranslations()],
      componentProperties: { options: STATUS_OPTIONS, chosen, showFilter },
    },
  );
  return { chosen, user: userEvent.setup() };
}

describe('ListToolbar filter panel', () => {
  it("AC-DASH-13 the Filter button opens a panel that projects the caller's selects", async () => {
    const { user, chosen } = await renderWithFilters();
    const button = screen.getByRole('button', { name: 'Filter' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(button);

    const panel = await screen.findByRole('dialog', { name: 'Filters' });
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const status = within(panel).getByRole('combobox', { name: 'Status' });

    await user.click(status);
    await user.click(await screen.findByRole('option', { name: 'Under review' }));
    expect(chosen).toHaveBeenCalledWith('Under review');
    // Choosing in a select leaves the panel open.
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeTruthy();
  });

  it('AC-DASH-13 Escape and a click on the button close the panel, and focus returns to the button', async () => {
    const { user } = await renderWithFilters();
    const button = screen.getByRole('button', { name: 'Filter' });

    await user.click(button);
    await screen.findByRole('dialog', { name: 'Filters' });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape', keyCode: 27 });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(document.activeElement).toBe(button);

    await user.click(button);
    await screen.findByRole('dialog', { name: 'Filters' });
    await user.click(button);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('AC-DASH-13 has no Filter button when the caller turns the filter off', async () => {
    await renderWithFilters(false);
    expect(screen.queryByRole('button', { name: 'Filter' })).toBeNull();
  });
});
