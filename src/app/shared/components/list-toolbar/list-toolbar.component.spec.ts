import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '../../../../testing';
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
