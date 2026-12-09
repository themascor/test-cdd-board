import type { Policy } from '../../../api/generated';

/** What a request of the pipeline has reached. */
export type Progress =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly policies: readonly Policy[] }
  | { readonly kind: 'failed' };

/** The pipeline's state: how far the latest request is, and the policies to show meanwhile. */
export interface PageState {
  readonly progress: Progress['kind'];
  readonly policies: readonly Policy[];
  /** A request has ended, in success or failure, since the store started. */
  readonly loaded: boolean;
}

/** The state before the first request has answered. */
export const INITIAL_STATE: PageState = { progress: 'loading', policies: [], loaded: false };
