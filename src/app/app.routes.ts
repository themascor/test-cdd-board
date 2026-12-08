import { Routes } from '@angular/router';

const loadComingSoon = () =>
  import('./features/coming-soon/coming-soon.routes').then((m) => m.routes);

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
  { path: 'brokers', loadChildren: loadComingSoon },
  { path: 'submissions', loadChildren: loadComingSoon },
  { path: 'organizations', loadChildren: loadComingSoon },
  { path: 'goals-rules', loadChildren: loadComingSoon },
  { path: 'admin', loadChildren: loadComingSoon },
  { path: '**', redirectTo: 'dashboard' },
];
