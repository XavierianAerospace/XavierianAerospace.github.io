/**
  API Service - Servicio base para comunicación con el servidor XAE
  Este servicio actúa como wrapper de HttpClient con:
  Manejo centralizado de errores
  CRUD
  Soporte para headers de autenticación
 */

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, retry, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

// Importar modelos
import {
  Member,
  Project,
  Task,
} from '../models';



//Interfaz para errores del API
export interface ApiError {
  message: string;
  code?: string;
  status: number;
  errors?: Record<string, string[]>;
}

// Opciones para las peticiones HTTP
export interface RequestOptions {
  headers?: HttpHeaders;
  params?: HttpParams | { [param: string]: string | string[] };
  withCredentials?: boolean;
  retries?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;
  private readonly endpoints = environment.endpoints;

  // Estado de conexión con el servidor
  private serverStatusSubject = new BehaviorSubject<'online' | 'offline' | 'unknown'>('unknown');
  public serverStatus$ = this.serverStatusSubject.asObservable();

  // Headers por defecto
  private defaultHeaders = new HttpHeaders({
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  });

  constructor() {
    // Verificar estado del servidor al iniciar
    this.checkServerStatus();
  }

  //METODOS HTTP


  get<T>(endpoint: string, options?: RequestOptions): Observable<T> {
    const url = this.buildUrl(endpoint);
    return this.http.get<T>(url, this.buildOptions(options)).pipe(
      retry(options?.retries ?? 1),
      catchError(error => this.handleError(error))
    );
  }

  post<T>(endpoint: string, body: unknown, options?: RequestOptions): Observable<T> {
    const url = this.buildUrl(endpoint);
    return this.http.post<T>(url, body, this.buildOptions(options)).pipe(
      catchError(error => this.handleError(error))
    );
  }


  put<T>(endpoint: string, body: unknown, options?: RequestOptions): Observable<T> {
    const url = this.buildUrl(endpoint);
    return this.http.put<T>(url, body, this.buildOptions(options)).pipe(
      catchError(error => this.handleError(error))
    );
  }


  // Obtiene la lista de miembros del semillero/
  getMembers(): Observable<Member[]> {
    return this.get<Member[]>(this.endpoints.members);
  }




  // Obtiene todos los proyectos
  getAllProjects(): Observable<Project[]> {
    return this.get<Project[]>(this.endpoints.projects).pipe(
      map(response => Array.isArray(response) ? response : [])
    );
  }

  // Obtiene un proyecto por su ID
  getProjectById(id: number): Observable<Project> {
    return this.get<Project>(`${this.endpoints.projects}/${id}`);
  }


  // MÉTODOS DE TAREAS
  // Obtiene todas las tareas sin paginación
  getAllTasks(): Observable<Task[]> {
    return this.get<Task[]>(this.endpoints.tasks).pipe(
      map(response => Array.isArray(response) ? response : [])
    );
  }

  // MÉTODOS DE IMPRESORA 3D
  // Obtiene información de la impresora 3D
  getPrinterInfo(): Observable<any> {
    return this.get<any>(this.endpoints.printer);
  }

  // Obtiene las reservas de la impresora
  getReservations(): Observable<any[]> {
    return this.get<any[]>(this.endpoints.reservations).pipe(
      map(response => Array.isArray(response) ? response : [])
    );
  }

  // Crea una nueva reserva de impresora
  createReservation(data: any): Observable<any> {
    return this.post<any>(this.endpoints.reservations, data);
  }


  // MÉTODOS ADICIONALES
  // Verifica el estado del servidor
  checkServerStatus(): void {
    this.http.get(`${this.baseUrl}/health`, { observe: 'response' }).pipe(
      catchError(() => {
        this.serverStatusSubject.next('offline');
        return throwError(() => new Error('Server offline'));
      })
    ).subscribe({
      next: () => this.serverStatusSubject.next('online'),
      error: () => this.serverStatusSubject.next('offline')
    });
  }

  // Construye la URL completa para un endpoint
  private buildUrl(endpoint: string): string {
    // Si el endpoint ya es una URL completa, retornarla
    if (endpoint.startsWith('http://') || endpoint.startsWith('https://')) {
      return endpoint;
    }
    // Si no comienza con /, agregarlo
    const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return `${this.baseUrl}${normalizedEndpoint}`;
  }

  // Construye las opciones de la petición HTTP
  private buildOptions(options?: RequestOptions): { headers: HttpHeaders; params?: HttpParams; withCredentials?: boolean } {
    return {
      headers: options?.headers ?? this.defaultHeaders,
      params: options?.params instanceof HttpParams ? options.params : new HttpParams({ fromObject: options?.params ?? {} }),
      withCredentials: options?.withCredentials ?? false
    };
  }



  // Maneja los errores de las peticiones HTTP
  private handleError(error: HttpErrorResponse): Observable<never> {
    let apiError: ApiError;

    if (error.error instanceof ErrorEvent) {
      // Error del cliente (network error, etc.)
      apiError = {
        message: 'Error de conexión. Por favor, verifica tu conexión a internet.',
        code: 'NETWORK_ERROR',
        status: 0
      };
    } else {
      // Error del servidor
      apiError = {
        message: error.error?.message || this.getDefaultErrorMessage(error.status),
        code: error.error?.code || `HTTP_${error.status}`,
        status: error.status,
        errors: error.error?.errors
      };
    }

    // Log del error para debugging
    console.error('API Error:', {
      url: error.url,
      status: error.status,
      message: apiError.message
    });

    // Actualizar estado del servidor si es error de conexión
    if (error.status === 0 || error.status === 503) {
      this.serverStatusSubject.next('offline');
    }

    return throwError(() => apiError);
  }

  // Obtiene un mensaje de error por defecto según el código HTTP (Generado con IA)
  private getDefaultErrorMessage(status: number): string {
    const messages: Record<number, string> = {
      0: 'No se puede conectar con el servidor',
      400: 'Solicitud inválida',
      401: 'No autorizado. Por favor, inicia sesión nuevamente',
      403: 'No tienes permisos para realizar esta acción',
      404: 'Recurso no encontrado',
      409: 'Conflicto con el estado actual del recurso',
      422: 'Error de validación',
      429: 'Demasiadas solicitudes. Por favor, espera un momento',
      500: 'Error interno del servidor',
      502: 'Error de gateway',
      503: 'Servicio no disponible',
      504: 'Tiempo de espera agotado'
    };

    return messages[status] || 'Ha ocurrido un error inesperado';
  }
}
