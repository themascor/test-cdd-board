import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';

import { provideTestTranslations } from '@testing/index';

import { DataStateComponent } from './data-state.component';
import type { SkeletonShape } from './models/data-state.model';

interface HostState {
  skeletonShape?: SkeletonShape;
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
       ${state.skeletonShape ? '[skeletonShape]="skeletonShape"' : ''}
       (retry)="retry()"
     >
       <p>Three accounts</p>
       <p empty-state>No accounts yet</p>
     </app-data-state>`,
    {
      imports: [DataStateComponent],
      providers: [provideTestTranslations()],
      componentProperties: {
        skeletonShape: undefined,
        loading: false,
        error: false,
        empty: false,
        ...state,
        retry,
      },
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

  it('AC-UI-21 loading passes skeletonShape rows to the shared skeleton', async () => {
    const { container } = await renderBlock({ loading: true, skeletonShape: 'rows' });

    expect(container.querySelectorAll('app-skeleton [data-skeleton-row]')).toHaveLength(4);
    expect(container.querySelector('app-skeleton [data-skeleton-line]')).toBeNull();
  });

  it('AC-UI-21 loading draws text lines unless the block asks for rows', async () => {
    const { container } = await renderBlock({ loading: true });

    expect(container.querySelectorAll('app-skeleton [data-skeleton-line]')).toHaveLength(7);
    expect(container.querySelector('app-skeleton [data-skeleton-row]')).toBeNull();
  });

  it('AC-UI-20 loading keeps the busy status of the card the skeleton draws', async () => {
    await renderBlock({ loading: true, skeletonShape: 'rows' });

    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status', { name: 'Loading' }).hasAttribute('data-skeleton')).toBe(
      true,
    );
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
