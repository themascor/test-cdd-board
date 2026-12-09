import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '../../../../../testing';
import { Paginator } from './paginator.component';

async function renderPaginator(page: number, pageCount: number) {
  const pageChange = vi.fn<(page: number) => void>();
  await render(Paginator, {
    providers: [provideTestTranslations()],
    inputs: { page, pageCount },
    on: { pageChange },
  });
  return { pageChange, user: userEvent.setup() };
}

describe('Paginator', () => {
  it('AC-DASH-16 shows "Page X of Y" in a labelled navigation', async () => {
    await renderPaginator(2, 5);

    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeTruthy();
    expect(screen.getByText('Page 2 of 5')).toBeTruthy();
  });

  it('AC-DASH-16 Previous asks for the page before and Next for the page after', async () => {
    const { pageChange, user } = await renderPaginator(2, 5);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Previous' }));

    expect(pageChange.mock.calls).toEqual([[3], [1]]);
  });

  it('AC-DASH-16 Previous is disabled on the first page', async () => {
    const { pageChange, user } = await renderPaginator(1, 5);

    const previous = screen.getByRole<HTMLButtonElement>('button', { name: 'Previous' });
    expect(previous.disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(false);
    await user.click(previous);
    expect(pageChange).not.toHaveBeenCalled();
  });

  it('AC-DASH-16 Next is disabled on the last page', async () => {
    const { pageChange, user } = await renderPaginator(5, 5);

    const next = screen.getByRole<HTMLButtonElement>('button', { name: 'Next' });
    expect(next.disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Previous' }).disabled).toBe(
      false,
    );
    await user.click(next);
    expect(pageChange).not.toHaveBeenCalled();
  });

  it('AC-DASH-16 both buttons are disabled when there is one page', async () => {
    await renderPaginator(1, 1);

    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Previous' }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(true);
    expect(screen.getByText('Page 1 of 1')).toBeTruthy();
  });
});
