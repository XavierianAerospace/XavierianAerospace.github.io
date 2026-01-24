/**
  AuthInterceptor - Interceptor de Autenticación HTTP
  Intercepta todas las peticiones HTTP para:
  - Adjuntar automáticamente el token de acceso
  - Manejar errores 401 (no autorizado)

 */

import { inject } from '@angular/core';
import {
  HttpRequest,
  HttpEvent,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpHandlerFn
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

// URLs que no requieren autenticación
const PUBLIC_URLS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/public/'
];


export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
  const authService = inject(AuthService);

  // Verificar si la URL requiere autenticación
  if (isPublicUrl(req.url)) {
    return next(req);
  }

  // Obtener token
  const token = authService.getAccessToken();

  if (token) {
    req = addTokenToRequest(req, token);
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Si el error es 401, el token puede haber expirado
      if (error.status === 401) {
        return handleUnauthorizedError(error, authService);
      }

      return throwError(() => error);
    })
  );
};


function isPublicUrl(url: string): boolean {
  return PUBLIC_URLS.some(publicUrl => url.includes(publicUrl));
}


function addTokenToRequest(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });
}


function handleUnauthorizedError(
  error: HttpErrorResponse,
  authService: AuthService
): Observable<never> {
  // El token es inválido o expiró, hacer logout
  console.warn('Token inválido o expirado, cerrando sesión...');
  authService.logout(true);

  return throwError(() => error);
}
