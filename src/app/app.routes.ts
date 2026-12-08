import { Route, Routes } from '@angular/router';

/**
 * A nav section without a designed screen (DEC-05): it lazy-loads the coming-soon feature,
 * and `data.section` names the section for that page.
 */
function comingSoon(path: string, section: string): Route {
  return {
    path,
    loadChildren: () => import('./features/coming-soon/coming-soon.routes').then((m) => m.routes),
    data: { section },
  };
}

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    loadChildren: () => import('./features/dashboard/dashboard.routes').then((m) => m.routes),
  },
  {
    path: 'accounts/:id',
    loadChildren: () => import('./features/account/account.routes').then((m) => m.routes),
  },
  comingSoon('brokers', 'brokers'),
  comingSoon('submissions', 'submissions'),
  comingSoon('organizations', 'organizations'),
  comingSoon('goals-rules', 'goalsRules'),
  comingSoon('admin', 'admin'),
  { path: '**', redirectTo: 'dashboard' },
];
