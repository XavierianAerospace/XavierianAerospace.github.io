import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';

interface RegisterForm {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  carrera: string;
  semestre: number;
  motivacion: string;
  aceptaTerminos: boolean;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.scss'
})
export class RegisterComponent implements OnInit, OnDestroy {
  // Modelo del formulario
  form: RegisterForm = {
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    carrera: '',
    semestre: 1,
    motivacion: '',
    aceptaTerminos: false
  };

  // Estados
  isLoading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';
  showPassword: boolean = false;
  showConfirmPassword: boolean = false;
  currentStep: number = 1;
  totalSteps: number = 3;

  // Opciones de carrera
  carreras: string[] = [
    'Ingeniería Aeronáutica',
    'Ingeniería Mecánica',
    'Ingeniería Electrónica',
    'Ingeniería de Sistemas',
    'Ingeniería Civil',
    'Ingeniería Industrial',
    'Física',
    'Matemáticas',
    'Otra'
  ];

  // Subject para cleanup de subscripciones
  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // Si ya está autenticado, redirigir al home
    if (this.authService.isLoggedIn()) {
      this.router.navigate(['/']);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Toggle para mostrar/ocultar contraseña
   */
  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  /**
   * Toggle para mostrar/ocultar confirmación de contraseña
   */
  toggleConfirmPassword(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  /**
   * Avanza al siguiente paso del formulario
   */
  nextStep(): void {
    if (this.validateCurrentStep()) {
      this.currentStep++;
      this.errorMessage = '';
    }
  }

  /**
   * Retrocede al paso anterior del formulario
   */
  prevStep(): void {
    if (this.currentStep > 1) {
      this.currentStep--;
      this.errorMessage = '';
    }
  }

  /**
   * Valida el paso actual del formulario
   */
  validateCurrentStep(): boolean {
    this.errorMessage = '';

    switch (this.currentStep) {
      case 1: // Datos personales
        if (!this.form.fullName.trim()) {
          this.errorMessage = 'Por favor ingresa tu nombre completo';
          return false;
        }
        if (!this.form.email.trim()) {
          this.errorMessage = 'Por favor ingresa tu email';
          return false;
        }
        if (!this.isValidEmail(this.form.email)) {
          this.errorMessage = 'Por favor ingresa un email válido';
          return false;
        }
        if (!this.form.email.endsWith('@javeriana.edu.co')) {
          this.errorMessage = 'Debes usar tu correo institucional (@javeriana.edu.co)';
          return false;
        }
        return true;

      case 2: // Seguridad
        if (!this.form.password) {
          this.errorMessage = 'Por favor ingresa una contraseña';
          return false;
        }
        if (this.form.password.length < 8) {
          this.errorMessage = 'La contraseña debe tener al menos 8 caracteres';
          return false;
        }
        if (!this.hasUpperCase(this.form.password)) {
          this.errorMessage = 'La contraseña debe contener al menos una mayúscula';
          return false;
        }
        if (!this.hasNumber(this.form.password)) {
          this.errorMessage = 'La contraseña debe contener al menos un número';
          return false;
        }
        if (this.form.password !== this.form.confirmPassword) {
          this.errorMessage = 'Las contraseñas no coinciden';
          return false;
        }
        return true;

      case 3: // Información académica
        if (!this.form.carrera) {
          this.errorMessage = 'Por favor selecciona tu carrera';
          return false;
        }
        if (!this.form.motivacion.trim()) {
          this.errorMessage = 'Por favor cuéntanos tu motivación para unirte';
          return false;
        }
        if (this.form.motivacion.trim().length < 50) {
          this.errorMessage = 'La motivación debe tener al menos 50 caracteres';
          return false;
        }
        if (!this.form.aceptaTerminos) {
          this.errorMessage = 'Debes aceptar los términos y condiciones';
          return false;
        }
        return true;

      default:
        return false;
    }
  }

  /**
   * Submit del formulario completo
   * Usa el AuthService.register() que conecta con /api/v1/auth/register
   */
  onSubmit(): void {
    if (!this.validateCurrentStep()) {
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    // Usar el método register() del AuthService
    this.authService.register({
      email: this.form.email,
      password: this.form.password,
      fullName: this.form.fullName,
      phone: '',
      institution: 'Pontificia Universidad Javeriana',
      program: this.form.carrera,
      semester: this.form.semestre
    }, true) // autoLogin = true
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: (response) => {
        this.isLoading = false;
        this.successMessage = '¡Registro exitoso!';

        // Redirigir al home (ya está autenticado gracias a autoLogin)
        setTimeout(() => {
          this.router.navigate(['/']);
        }, 1500);
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error en registro:', error);
        
        // Manejar errores específicos del middleware
        if (error.status === 0) {
          this.errorMessage = 'No se puede conectar con el servidor. Asegúrate de que el servidor esté corriendo (npm run server).';
        } else if (error.status === 409) {
          this.errorMessage = 'Este email ya está registrado. ¿Quieres iniciar sesión?';
        } else if (error.status === 400) {
          this.errorMessage = error.message || 'Datos de registro inválidos.';
        } else {
          this.errorMessage = error.message || 'Error al crear la cuenta. Por favor intenta de nuevo.';
        }
      }
    });
  }

  /**
   * Valida formato de email
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Verifica si la contraseña tiene mayúsculas (público para el template)
   */
  hasUpperCase(str: string): boolean {
    return /[A-Z]/.test(str);
  }

  /**
   * Verifica si la contraseña tiene números (público para el template)
   */
  hasNumber(str: string): boolean {
    return /\d/.test(str);
  }

  /**
   * Calcula la fortaleza de la contraseña
   */
  getPasswordStrength(): { level: string; percentage: number; color: string } {
    const password = this.form.password;
    let score = 0;

    if (password.length >= 8) score += 25;
    if (password.length >= 12) score += 15;
    if (this.hasUpperCase(password)) score += 20;
    if (/[a-z]/.test(password)) score += 10;
    if (this.hasNumber(password)) score += 20;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score += 10;

    if (score < 30) return { level: 'Débil', percentage: score, color: '#ff3366' };
    if (score < 60) return { level: 'Regular', percentage: score, color: '#ffaa00' };
    if (score < 80) return { level: 'Buena', percentage: score, color: '#66ff66' };
    return { level: 'Fuerte', percentage: 100, color: '#00ffff' };
  }

  /**
   * Obtiene el porcentaje de progreso del formulario
   */
  getProgressPercentage(): number {
    return (this.currentStep / this.totalSteps) * 100;
  }
}
