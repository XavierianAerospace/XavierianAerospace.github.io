import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { LoginRequest } from '../../../core/models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class LoginComponent implements OnInit, OnDestroy {
  // Modelo del formulario
  email: string = '';
  password: string = '';
  rememberMe: boolean = false;

  // Estados
  isLoading: boolean = false;
  errorMessage: string = '';
  showPassword: boolean = false;

  // URL de retorno después del login
  private returnUrl: string = '/';

  // Subject para cleanup de subscripciones
  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // Obtener URL de retorno de los query params
    this.returnUrl = this.route.snapshot.queryParams['returnUrl'] || '/';

    // Si ya está autenticado, redirigir
    if (this.authService.isLoggedIn()) {
      this.router.navigate([this.returnUrl]);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }


  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }


  onSubmit(): void {
    // Limpiar errores previos
    this.errorMessage = '';

    // Validación básica
    if (!this.email || !this.password) {
      this.errorMessage = 'Por favor completa todos los campos';
      return;
    }

    // Validación de formato de email
    if (!this.isValidEmail(this.email)) {
      this.errorMessage = 'Por favor ingresa un email válido';
      return;
    }

    // Validación de longitud de contraseña
    if (this.password.length < 6) {
      this.errorMessage = 'La contraseña debe tener al menos 6 caracteres';
      return;
    }

    this.isLoading = true;

    const credentials: LoginRequest = {
      email: this.email.trim().toLowerCase(),
      password: this.password
    };

    // Usar el servidor real para autenticación
    this.authService.login(credentials, this.rememberMe)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.isLoading = false;

          // Redirigir a la URL de retorno o al home
          this.router.navigate([this.returnUrl]);
        },
        error: (error) => {
          this.isLoading = false;

          // Mostrar mensaje de error
          this.errorMessage = error.error?.message || error.message || 'Error al iniciar sesión';

          // Limpiar contraseña por seguridad
          this.password = '';
        }
      });
  }


  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }


  fillDemoCredentials(): void {
    this.email = 'demo@javeriana.edu.co';
    this.password = 'demo123';
    this.errorMessage = '';
  }


  fillAdminCredentials(): void {
    this.email = 'admin@javeriana.edu.co';
    this.password = 'admin123';
    this.errorMessage = '';
  }
}
