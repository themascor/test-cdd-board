import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

import type { RoutedDialogTarget } from './models/routed-dialog.model';

/** The dialog route the router is at, or `null` when it is at none. */
export function targetOf(state: RouterStateSnapshot, dataKey: string): RoutedDialogTarget | null {
  const params: Record<string, string> = {};
  let route: ActivatedRouteSnapshot | null = state.root;
  while (route) {
    for (const key of route.paramMap.keys) {
      params[key] = route.paramMap.get(key) ?? '';
    }
    const kind = route.routeConfig?.data?.[dataKey] as string | undefined;
    if (kind) return { kind, params };
    route = route.firstChild;
  }
  return null;
}

/** Whether two targets are the same dialog route with the same params. */
export function isSameTarget(a: RoutedDialogTarget | null, b: RoutedDialogTarget | null): boolean {
  if (a === null || b === null) return a === b;
  const keys = new Set([...Object.keys(a.params), ...Object.keys(b.params)]);
  return a.kind === b.kind && [...keys].every((key) => a.params[key] === b.params[key]);
}
