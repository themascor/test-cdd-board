import { Route, Routes } from '@angular/router';

export const APP_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    loadChildren: () =>
      import('@features/dashboard/dashboard.routes').then((module) => module.DASHBOARD_ROUTES),
  },
  {
    path: 'accounts/:id',
    loadChildren: () =>
      import('@features/account/account.routes').then((module) => module.ACCOUNT_ROUTES),
  },
  comingSoon('brokers', 'brokers'),
  comingSoon('submissions', 'submissions'),
  comingSoon('organizations', 'organizations'),
  comingSoon('goals-rules', 'goalsRules'),
  comingSoon('admin', 'admin'),
  { path: '**', redirectTo: 'dashboard' },
];

/**
 * A nav section without a designed screen (DEC-05): it lazy-loads the coming-soon feature,
 * and `data.section` names the section for that page.
 */
function comingSoon(path: string, section: string): Route {
  return {
    path,
    loadChildren: () =>
      import('@features/coming-soon/coming-soon.routes').then(
        (module) => module.COMING_SOON_ROUTES,
      ),
    data: { section },
  };
}
