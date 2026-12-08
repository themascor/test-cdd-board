import { Routes } from '@angular/router';

import { NotBuilt } from '../../shared/not-built/not-built';

export const routes: Routes = [{ path: '', component: NotBuilt, data: { feature: 'Coming soon' } }];
