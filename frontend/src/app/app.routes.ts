import { Routes } from '@angular/router';
import { DocDetail } from './pages/doc-detail';
import { Login } from './pages/login';
import { Search } from './pages/search';
import { SiteDetail } from './pages/site-detail';
import { SiteForm } from './pages/site-form';
import { SitesList } from './pages/sites-list';
import { SnapshotDocs } from './pages/snapshot-docs';
import { guestGuard, sessionGuard } from './session.guard';

export const routes: Routes = [
  { path: 'ingresar', component: Login, canActivate: [guestGuard] },
  {
    path: '',
    canActivate: [sessionGuard],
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
