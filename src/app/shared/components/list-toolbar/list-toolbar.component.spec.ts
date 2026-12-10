import { signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { NetworkStatus } from '@core/network/network-status';
import { provideTestTranslations } from '@testing/index';

import { SelectComponent } from '../select/select.component';
import { ListToolbar } from './list-toolbar.component';
import type { ToolbarOption } from './models/list-toolbar.model';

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

const SORT_OPTIONS: readonly ToolbarOption[] = [
  { id: 'name', labelKey: 'dashboard.myAccounts.sort.name' },
  { id: 'premium', labelKey: 'dashboard.myAccounts.sort.premium' },
];

const GROUP_OPTIONS: readonly ToolbarOption[] = [
  { id: 'none', labelKey: 'dashboard.myAccounts.group.none' },
  { id: 'status', labelKey: 'dashboard.myAccounts.group.status' },
];

async function renderWithMenus(options: { sort?: boolean; group?: boolean; showNew?: boolean }) {
  const sortChosen = vi.fn();
  const groupChosen = vi.fn();
  const newClicked = vi.fn();
  await render(
    `<app-list-toolbar
       [sortOptions]="sortOptions"
       [groupOptions]="groupOptions"
       [showNew]="showNew"
       (sortChosen)="sortChosen($event)"
       (groupChosen)="groupChosen($event)"
       (newClicked)="newClicked()" />`,
    {
      imports: [ListToolbar],
      providers: [provideTestTranslations()],
      componentProperties: {
        sortOptions: options.sort === false ? [] : SORT_OPTIONS,
        groupOptions: options.group === false ? [] : GROUP_OPTIONS,
        showNew: options.showNew ?? false,
        sortChosen,
        groupChosen,
        newClicked,
      },
    },
  );
  return { sortChosen, groupChosen, newClicked, user: userEvent.setup() };
}

describe('ListToolbar sort and group menus', () => {
  it('AC-DASH-14 the Sort menu offers every option ascending and descending and emits the choice', async () => {
    const { user, sortChosen } = await renderWithMenus({});

    await user.click(screen.getByRole('button', { name: 'Sort' }));

    const menu = await screen.findByRole('menu', { name: 'Sort' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent.trim().replace(/\s+/g, ' ')),
    ).toEqual([
      'Account name Ascending',
      'Account name Descending',
      'Premium Ascending',
      'Premium Descending',
    ]);

    await user.click(within(menu).getByRole('menuitem', { name: 'Premium Descending' }));
    expect(sortChosen).toHaveBeenCalledWith({ field: 'premium', order: 'desc' });
    await waitFor(() => {
      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  it('AC-DASH-14 choosing an ascending item emits order asc', async () => {
    const { user, sortChosen } = await renderWithMenus({});

    await user.click(screen.getByRole('button', { name: 'Sort' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Account name Ascending' }));

    expect(sortChosen).toHaveBeenCalledWith({ field: 'name', order: 'asc' });
  });

  it("the Group menu offers the caller's options and emits the chosen id", async () => {
    const { user, groupChosen } = await renderWithMenus({});

    await user.click(screen.getByRole('button', { name: 'Group' }));
    const menu = await screen.findByRole('menu', { name: 'Group' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent.trim()),
    ).toEqual(['None', 'Status']);

    await user.click(within(menu).getByRole('menuitem', { name: 'Status' }));
    expect(groupChosen).toHaveBeenCalledWith('status');
  });

  it('a toolbar without sort or group options shows neither button', async () => {
    await renderWithMenus({ sort: false, group: false });

    expect(screen.queryByRole('button', { name: 'Sort' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Group' })).toBeNull();
  });
});

describe('ListToolbar new button', () => {
  it('shows "+ New" only when the caller asks for it, and emits on a click', async () => {
    const { user, newClicked } = await renderWithMenus({ showNew: true });

    await user.click(screen.getByRole('button', { name: '+ New' }));
    expect(newClicked).toHaveBeenCalledTimes(1);
  });

  it('has no "+ New" button by default', async () => {
    await renderWithMenus({});

    expect(screen.queryByRole('button', { name: '+ New' })).toBeNull();
  });
});

describe('ListToolbar "+ New" offline', () => {
  afterEach(() => {
    document.body.querySelector('.cdk-overlay-container')?.replaceChildren();
  });

  async function renderNew(options: { online: boolean; needsNetwork: boolean }) {
    const online = signal(options.online);
    const created = vi.fn();
    const view = await render(
      `<app-list-toolbar [showNew]="true" [newNeedsNetwork]="needsNetwork" (newClicked)="created()" />`,
      {
        imports: [ListToolbar],
        providers: [
          provideTestTranslations(),
          { provide: NetworkStatus, useValue: { online: online.asReadonly() } },
        ],
        componentProperties: { created, needsNetwork: options.needsNetwork },
      },
    );
    return {
      created,
      button: screen.getByRole('button', { name: '+ New' }),
      goOnline: () => {
        online.set(true);
        view.fixture.detectChanges();
      },
    };
  }

  it('AC-PWA-11 offline "+ New" is aria-disabled, focusable, shows the tooltip and sends nothing', async () => {
    const { button, created } = await renderNew({ online: false, needsNetwork: true });
    expect(button.getAttribute('aria-disabled')).toBe('true');

    await userEvent.click(button);
    expect(created).not.toHaveBeenCalled();

    button.focus();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip.textContent.trim()).toBe("You're offline. Reconnect to make changes.");
    expect(button.getAttribute('aria-describedby')).toBe(tooltip.id);
  });

  it('AC-PWA-11 online "+ New" works, and offline it works again once the connection returns', async () => {
    const { button, created, goOnline } = await renderNew({ online: false, needsNetwork: true });

    goOnline();
    await userEvent.click(button);

    expect(button.getAttribute('aria-disabled')).toBeNull();
    expect(created).toHaveBeenCalledTimes(1);
  });

  it('AC-PWA-11 a toolbar that does not ask for it leaves "+ New" alone offline', async () => {
    const { button, created } = await renderNew({ online: false, needsNetwork: false });

    await userEvent.click(button);

    expect(button.getAttribute('aria-disabled')).toBeNull();
    expect(created).toHaveBeenCalledTimes(1);
  });
});
