/**
 * AuthService - Servicio de Autenticación JWT
 * Maneja login/logout, almacenamiento de tokens y estado de sesión
 */

import { Injectable, PLATFORM_ID, Inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, throwError } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  User,
  LoginRequest,
  LoginResponse
} from '../models';

// Constantes de almacenamiento
const STORAGE_KEYS = {
  ACCESS_TOKEN: 'xae_access_token',
  REFRESH_TOKEN: 'xae_refresh_token',
  USER_DATA: 'xae_user_data',
  TOKEN_EXPIRY: 'xae_token_expiry',
  REMEMBER_ME: 'xae_remember_me'
} as const;

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly apiUrl = environment.apiBaseUrl;
  private isBrowser: boolean;

  // Estado de autenticación
  private isAuthenticatedSubject = new BehaviorSubject<boolean>(false);
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  private isLoadingSubject = new BehaviorSubject<boolean>(true);

  // Observables públicos
  public isAuthenticated$ = this.isAuthenticatedSubject.asObservable();
  public currentUser$ = this.currentUserSubject.asObservable();
  public isLoading$ = this.isLoadingSubject.asObservable();

  constructor(
    private http: HttpClient,
    private router: Router,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
    this.initializeAuth();
  }

  // Inicializa el estado de autenticación
  private initializeAuth(): void {
    if (!this.isBrowser) {
      this.isLoadingSubject.next(false);
      return;
    }

    const token = this.getAccessToken();
    const userData = this.getUserData();

    if (token && userData) {
      // Verificar si el token no ha expirado
      if (!this.isTokenExpired()) {
        this.isAuthenticatedSubject.next(true);
        this.currentUserSubject.next(userData);
      } else {
        // Token expirado, limpiar sesión
        this.logout(false);
      }
    }

    this.isLoadingSubject.next(false);
  }

  // Login de usuario
  login(credentials: LoginRequest, rememberMe: boolean = false): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/auth/login`, credentials)
      .pipe(
        tap(response => {
          this.handleLoginSuccess(response, rememberMe);
        }),
        catchError(error => this.handleAuthError(error))
      );
  }

  //Registro de usuario
  register(userData: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    institution?: string;
    program?: string;
    semester?: number;
  }, autoLogin: boolean = true): Observable<LoginResponse> {
    return this.http.post<{
      success: boolean;
      message: string;
      user: User;
      accessToken: string;
      refreshToken: string;
      expiresIn: number;
    }>(`${this.apiUrl}/auth/register`, {
      email: userData.email,
      password: userData.password,
      fullName: userData.fullName,
      username: userData.email.split('@')[0],
      phone: userData.phone || '',
      institution: userData.institution || 'Pontificia Universidad Javeriana',
      program: userData.program || '',
      semester: userData.semester || 1
    }).pipe(
      map(response => ({
        user: response.user,
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
        expiresIn: response.expiresIn
      })),
      tap(response => {
        if (autoLogin) {
          this.handleLoginSuccess(response, true); // Remember me = true para nuevos registros
        }
      }),
      catchError(error => this.handleAuthError(error))
    );
  }

  // Maneja el éxito del login
  private handleLoginSuccess(response: LoginResponse, rememberMe: boolean): void {
    if (!this.isBrowser || !response.accessToken || !response.user) return;

    const storage = rememberMe ? localStorage : sessionStorage;

    // Guardar tokens
    storage.setItem(STORAGE_KEYS.ACCESS_TOKEN, response.accessToken);
    if (response.refreshToken) {
      storage.setItem(STORAGE_KEYS.REFRESH_TOKEN, response.refreshToken);
    }

    // Guardar datos del usuario
    storage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(response.user));

    // Guardar tiempo de expiración
    const expiryTime = Date.now() + (response.expiresIn * 1000);
    storage.setItem(STORAGE_KEYS.TOKEN_EXPIRY, expiryTime.toString());

    // Guardar preferencia de remember me
    localStorage.setItem(STORAGE_KEYS.REMEMBER_ME, rememberMe.toString());

    // Actualizar estado
    this.isAuthenticatedSubject.next(true);
    this.currentUserSubject.next(response.user);
  }

  // Logout de usuario
  logout(redirectToLogin: boolean = true): void {
    if (this.isBrowser) {
      // Limpiar ambos storages
      Object.values(STORAGE_KEYS).forEach(key => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      });
    }

    // Actualizar estado
    this.isAuthenticatedSubject.next(false);
    this.currentUserSubject.next(null);

    // Redirigir a login
    if (redirectToLogin) {
      this.router.navigate(['/login']);
    }
  }

  // Obtiene el token de acceso actual
  getAccessToken(): string | null {
    if (!this.isBrowser) return null;

    return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) ||
           sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  }

  // Obtiene los datos del usuario desde storage
  private getUserData(): User | null {
    if (!this.isBrowser) return null;

    const data = localStorage.getItem(STORAGE_KEYS.USER_DATA) ||
                 sessionStorage.getItem(STORAGE_KEYS.USER_DATA);

    if (data) {
      try {
        return JSON.parse(data);
      } catch {
        return null;
      }
    }
    return null;
  }

  // Obtiene el tiempo de expiración del token
  private getTokenExpiry(): number | null {
    if (!this.isBrowser) return null;

    const expiry = localStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRY) ||
                   sessionStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRY);

    return expiry ? parseInt(expiry, 10) : null;
  }

  // Verifica si el token ha expirado
  isTokenExpired(): boolean {
    const expiryTime = this.getTokenExpiry();
    if (!expiryTime) return true;

    return Date.now() >= expiryTime;
  }

  // Obtiene el usuario actual de forma síncrona
  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  // Verifica si el usuario está autenticado de forma síncrona
  isLoggedIn(): boolean {
    return this.isAuthenticatedSubject.value;
  }

  // Maneja errores de autenticación (generado con IA)
  private handleAuthError(error: HttpErrorResponse): Observable<never> {
    let message = 'Error de autenticación';

    if (error.status === 401) {
      message = 'Credenciales inválidas';
    } else if (error.status === 403) {
      message = 'Acceso denegado';
    } else if (error.status === 0) {
      message = 'No se puede conectar con el servidor';
    } else if (error.error?.message) {
      message = error.error.message;
    }

    return throwError(() => ({
      status: error.status,
      message,
      error: error.error
    }));
  }
}
