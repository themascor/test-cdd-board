import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '../../../../testing';
import { DataStateComponent } from './data-state.component';

interface HostState {
  loading?: boolean;
  error?: boolean;
  empty?: boolean;
}

async function renderBlock(state: HostState = {}) {
  const retry = vi.fn();
  const view = await render(
    `<app-data-state
       [loading]="loading"
       [error]="error"
       [empty]="empty"
       [skeletonHeight]="240"
       (retry)="retry()"
     >
       <p>Three accounts</p>
       <p empty-state>No accounts yet</p>
     </app-data-state>`,
    {
      imports: [DataStateComponent],
      providers: [provideTestTranslations()],
      componentProperties: { loading: false, error: false, empty: false, ...state, retry },
    },
  );
  return { ...view, retry };
}

describe('DataStateComponent', () => {
  it('AC-DATA-11 AC-A11Y-08 loading shows a skeleton of the block height marked aria-busy', async () => {
    await renderBlock({ loading: true });

    const skeleton = screen.getByRole('status', { name: 'Loading' });
    expect(skeleton.getAttribute('aria-busy')).toBe('true');
    expect(skeleton.style.height).toBe('240px');
    expect(screen.queryByText('Three accounts')).toBeNull();
    expect(screen.queryByText('No accounts yet')).toBeNull();
  });

  it('AC-DATA-11 an error shows a message and a Retry button that emits retry', async () => {
    const { retry } = await renderBlock({ error: true });

    expect(screen.getByText('Something went wrong. Try again.')).toBeTruthy();
    expect(screen.queryByText('Three accounts')).toBeNull();
    expect(retry).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('AC-DATA-11 an empty block shows the empty content the block projects', async () => {
    await renderBlock({ empty: true });

    expect(screen.getByText('No accounts yet')).toBeTruthy();
    expect(screen.queryByText('Three accounts')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('AC-DATA-11 a block with data shows its content and none of the states', async () => {
    await renderBlock();

    expect(screen.getByText('Three accounts')).toBeTruthy();
    expect(screen.queryByText('No accounts yet')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('AC-DATA-11 loading wins over a stale error or empty flag', async () => {
    await renderBlock({ loading: true, error: true, empty: true });

    screen.getByRole('status', { name: 'Loading' });
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('AC-DATA-11 an error wins over empty', async () => {
    await renderBlock({ error: true, empty: true });

    screen.getByRole('button', { name: 'Retry' });
    expect(screen.queryByText('No accounts yet')).toBeNull();
  });
});
