import type { EnvironmentProviders } from '@angular/core';

import type { RoutedDialogConfig } from './models/routed-dialog.model';

/** Provides a routed dialog and starts it with the route that provides it. */
export function provideRoutedDialog<TRecord, TData>(
  _config: RoutedDialogConfig<TRecord, TData>,
): EnvironmentProviders {
  throw new Error('not implemented');
}
