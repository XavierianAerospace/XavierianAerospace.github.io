/**
 Configuracion de providers junto al Rounter con las rutas de la aplicacion y HttpClient con interceptores
 */

import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { routes } from './app.routes';

// Importar interceptores funcionales
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { errorInterceptor } from './core/interceptors/error.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    // Optimización de detección de cambios
    provideZoneChangeDetection({ eventCoalescing: true }),

    // Router con rutas de la aplicación
    provideRouter(routes),

    // HttpClient con interceptores
    provideHttpClient(
      withInterceptors([
        authInterceptor,   // Añade token JWT a las peticiones
        errorInterceptor   // Maneja errores HTTP globalmente
      ])
    )
  ]
};
