import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@auth0/auth0-angular';
import { filter, map, switchMap, take } from 'rxjs';

/** true/false cuando Auth0 ya terminó de revisar la sesión. */
const authenticated = () => {
  const auth = inject(AuthService);
  return auth.isLoading$.pipe(filter((loading) => !loading), switchMap(() => auth.isAuthenticated$), take(1));
};

export const sessionGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  return authenticated().pipe(map((ok) => ok || router.createUrlTree(['/ingresar'], { queryParams: { volver: state.url } })));
};

export const guestGuard: CanActivateFn = () => {
  const router = inject(Router);
  return authenticated().pipe(map((ok) => !ok || router.createUrlTree(['/sitios'])));
};
