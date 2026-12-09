import type { ComponentType } from '@angular/cdk/portal';
import type { Observable } from 'rxjs';

/** The dialog route the router is at: the value its `data` holds, and the params it sits under. */
export interface RoutedDialogTarget {
  /** The value of the route's `data` under the dialog's key, such as `new` or `edit`. */
  readonly kind: string;
  /** Every param of the route and of the routes above it, such as `id` and `policyId`. */
  readonly params: Readonly<Record<string, string>>;
}

/** What a use of the routed dialog hands to the data of its dialog component. */
export interface RoutedDialogContext<TRecord> {
  readonly target: RoutedDialogTarget;
  /** The record the route loaded; `null` when the route has none. */
  readonly record: TRecord | null;
  /** Leaves the dialog's route for the page behind it, which closes the dialog. */
  readonly cancel: () => void;
  /** Runs `work`; Escape and the backdrop wait until it settles, so its answer reaches the dialog. */
  readonly whileSaving: <T>(work: () => Promise<T>) => Promise<T>;
}

/** What a use of the routed dialog gives it (AD-21). */
export interface RoutedDialogConfig<TRecord, TData> {
  /** The key of the route `data` that names the dialog; its value is the target's `kind`. */
  readonly dataKey: string;
  /** The dialog's content. */
  readonly component: ComponentType<unknown>;
  /** The DOM id of the element that labels the dialog. */
  readonly titleId: string;
  /**
   * How to load the record, or `of(null)` for none. It runs in the injection context of the
   * route that provides the dialog. An error leaves the dialog unopened and goes back.
   */
  readonly loadRecord: (target: RoutedDialogTarget) => Observable<TRecord | null>;
  /** The URL the dialog's route sits over: where Cancel, Escape and the backdrop lead. */
  readonly backUrl: (target: RoutedDialogTarget) => string;
  /** Keep the query params of the dialog's URL when going back to `backUrl`. */
  readonly keepQueryParams?: boolean;
  /** The data of the dialog component, read when the dialog opens, in the same injection context. */
  readonly dialogData: (context: RoutedDialogContext<TRecord>) => TData;
}
