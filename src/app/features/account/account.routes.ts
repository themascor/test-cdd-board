import { Routes } from '@angular/router';

import { AccountPage } from './components/account-page/account-page.component';
import { accountResolver } from './data/account.resolver';

/** `/accounts/:id`: the resolver loads the account before the page activates (AC-ACCT-01). */
export const routes: Routes = [
  { path: '', component: AccountPage, resolve: { account: accountResolver } },
];
