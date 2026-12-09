import {
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
  type EnvironmentProviders,
} from '@angular/core';

import type { RoutedDialogConfig } from './models/routed-dialog.model';
import { RoutedDialog } from './routed-dialog.service';

/**
 * Provides a routed dialog and starts it with the route that provides it (AD-21). A dialog is
 * provided under one token, so a route's injector holds one routed dialog.
 */
export function provideRoutedDialog<TRecord, TData>(
  config: RoutedDialogConfig<TRecord, TData>,
): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: RoutedDialog, useFactory: () => new RoutedDialog(config) },
    provideEnvironmentInitializer(() => {
      inject(RoutedDialog);
    }),
  ]);
}
