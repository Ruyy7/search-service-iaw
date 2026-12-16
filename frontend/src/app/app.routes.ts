import { Routes } from '@angular/router';
import { authGuardFn } from '@auth0/auth0-angular';
import { DocDetail } from './pages/doc-detail';
import { Search } from './pages/search';
import { SiteDetail } from './pages/site-detail';
import { SiteForm } from './pages/site-form';
import { SitesList } from './pages/sites-list';
import { SnapshotDocs } from './pages/snapshot-docs';

export const routes: Routes = [
  {
    path: '',
    canActivate: [authGuardFn],
    children: [
      { path: 'sitios', component: SitesList },
      { path: 'sitios/nuevo', component: SiteForm },
      { path: 'sitios/:id', component: SiteDetail },
      { path: 'sitios/:id/editar', component: SiteForm },
      { path: 'sitios/:id/corridas/:snap', component: SnapshotDocs },
      { path: 'sitios/:id/corridas/:snap/docs/:docId', component: DocDetail },
      { path: 'busqueda', component: Search },
      { path: '**', redirectTo: 'sitios' },
    ],
  },
];
