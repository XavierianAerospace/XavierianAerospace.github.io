/**
 * ErrorInterceptor - Interceptor Global de Errores HTTP
 * Maneja errores de red, validación y timeouts
 */

import {
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpHandlerFn,
  HttpRequest,
  HttpEvent
} from '@angular/common/http';
import { Observable, throwError, TimeoutError } from 'rxjs';
import { catchError, timeout } from 'rxjs/operators';

// Timeout por defecto para peticiones (30 segundos)
const DEFAULT_TIMEOUT = 30000;

export const errorInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
): Observable<HttpEvent<unknown>> => {
  return next(req).pipe(
    timeout(DEFAULT_TIMEOUT),
    catchError((error: HttpErrorResponse | TimeoutError) => {
      return handleError(error, req.url);
    })
  );
};

function handleError(
  error: HttpErrorResponse | TimeoutError | Error,
  url: string
): Observable<never> {
  let errorMessage: string;
  let errorCode: string = 'UNKNOWN_ERROR';
  let statusCode: number = 0;

  if (error instanceof TimeoutError) {
    errorMessage = 'La solicitud tardó demasiado tiempo. Por favor, intenta de nuevo.';
    errorCode = 'TIMEOUT';
    statusCode = 408;
  } else if (error instanceof HttpErrorResponse) {
    statusCode = error.status;
    const result = parseHttpError(error);
    errorMessage = result.message;
    errorCode = result.code;
  } else {
    errorMessage = 'Ocurrió un error inesperado';
  }



  return throwError(() => ({
    status: statusCode,
    code: errorCode,
    message: errorMessage,
    originalError: error
  }));
}

// Parseo de errores http (generado por IA)
function parseHttpError(error: HttpErrorResponse): { message: string; code: string } {
  if (error.status === 0) {
    return {
      message: 'No se puede conectar con el servidor. Verifica tu conexión a internet.',
      code: 'NETWORK_ERROR'
    };
  }

  if (error.status >= 500) {
    return {
      message: 'Error en el servidor. Por favor, intenta más tarde.',
      code: 'SERVER_ERROR'
    };
  }

  switch (error.status) {
    case 400:
      return {
        message: error.error?.message || 'Datos inválidos. Verifica la información enviada.',
        code: 'BAD_REQUEST'
      };
    case 401:
      return {
        message: 'Sesión expirada. Por favor, inicia sesión nuevamente.',
        code: 'UNAUTHORIZED'
      };
    case 403:
      return {
        message: 'No tienes permisos para realizar esta acción.',
        code: 'FORBIDDEN'
      };
    case 404:
      return {
        message: 'El recurso solicitado no fue encontrado.',
        code: 'NOT_FOUND'
      };
    case 409:
      return {
        message: error.error?.message || 'Conflicto: el recurso ya existe.',
        code: 'CONFLICT'
      };
    case 422:
      return {
        message: formatValidationErrors(error.error),
        code: 'VALIDATION_ERROR'
      };
    case 429:
      return {
        message: 'Demasiadas solicitudes. Por favor, espera un momento.',
        code: 'RATE_LIMITED'
      };
    default:
      return {
        message: error.error?.message || `Error ${error.status}: ${error.statusText}`,
        code: `HTTP_${error.status}`
      };
  }
}

function formatValidationErrors(error: any): string {
  if (!error) return 'Error de validación';
  if (typeof error.message === 'string') return error.message;
  if (Array.isArray(error.errors)) {
    return error.errors.map((e: any) => e.message || e).join('. ');
  }
  if (typeof error.errors === 'object') {
    const messages: string[] = [];
    for (const field in error.errors) {
      const fieldErrors = error.errors[field];
      if (Array.isArray(fieldErrors)) {
        messages.push(...fieldErrors);
      } else {
        messages.push(fieldErrors);
      }
    }
    return messages.join('. ') || 'Error de validación';
  }
  return 'Error de validación en los datos enviados';
}
