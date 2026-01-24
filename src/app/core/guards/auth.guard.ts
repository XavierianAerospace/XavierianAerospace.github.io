/**
  AuthGuard - Guard de Autenticación
  Protege rutas que requieren autenticación.
  Redirige a login si el usuario no está autenticado.

 */

import { inject } from '@angular/core';
import {
  CanActivateFn,
  Router,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,

} from '@angular/router';
import { Observable, map, take } from 'rxjs';
import { AuthService } from '../services/auth.service';

//Guard  para proteger rutas que requieren autenticación

export const authGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
): Observable<boolean | UrlTree> => {
  const authService = inject(AuthService);
  const router = inject(Router);


  return authService.isLoading$.pipe(
    take(1),
    map(() => {
      if (authService.isLoggedIn()) {
        return true;
      }


      const returnUrl = state.url;


      return router.createUrlTree(['/login'], {
        queryParams: { returnUrl }
      });
    })
  );
};

// Guard para rutas accesibles sin autenticacion
export const guestGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
): Observable<boolean | UrlTree> => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.isLoading$.pipe(
    take(1),
    map(() => {
      if (!authService.isLoggedIn()) {
        return true;
      }

      // Usuario ya autenticado, redirigir al home
      return router.createUrlTree(['/']);
    })
  );
};



//  Guard para verificar si el usuario es administrador
export const adminGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
): boolean | UrlTree => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const user = authService.getCurrentUser();

  if (user && user.role === 'admin') {
    return true;
  }

  console.warn('Acceso denegado: se requiere rol de administrador');
  return router.createUrlTree(['/acceso-denegado']);
};


