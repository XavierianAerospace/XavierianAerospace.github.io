import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, interval } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-actlab',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './actlab.component.html',
  styleUrl: './actlab.component.scss'
})
export class ActLabComponent implements OnInit, OnDestroy {

  labStatus: any = null;
  isLoading = true;
  errorMessage = '';
  isAuthenticated = false;
  currentTime = '';

  /** Configuración lógica del laboratorio */
  readonly maxCapacity = 20;
  readonly labSchedule = '24 / 7';
  readonly accessMessage = 'El laboratorio opera 24/7, pero el acceso está restringido';

  private destroy$ = new Subject<void>();

  constructor(
    private apiService: ApiService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {

    this.authService.isAuthenticated$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isAuth => {
        this.isAuthenticated = isAuth;

        if (isAuth) {
          this.loadLaboratoryStatus();

          interval(30000)
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => this.loadLaboratoryStatus());
        }
      });

    interval(1000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.currentTime = new Date().toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        });
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadLaboratoryStatus(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.apiService.get('/laboratory')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          this.labStatus = data;
          this.isLoading = false;
        },
        error: () => {
          this.errorMessage = 'No se pudo cargar el estado del laboratorio';
          this.isLoading = false;
        }
      });
  }

  /** Estado operativo */
  getOperationalStatusLabel(): string {
    return this.labStatus?.isOpen
      ? '✓ OPERATIVO'
      : '✗ NO OPERATIVO';
  }

  /** Capacidad */
  getCapacityPercentage(): number {
    if (!this.labStatus) return 0;
    return Math.round(
      (this.labStatus.currentCapacity / this.maxCapacity) * 100
    );
  }

  /** Clases de estado */
  getLabStatusClass(): string {
    return this.labStatus?.isOpen ? 'lab-open' : 'lab-closed';
  }

  /** Equipos */
  getEquipmentStatusClass(status: string): string {
    const map: Record<string, string> = {
      'available': 'equipment-available',
      'in-use': 'equipment-in-use',
      'maintenance': 'equipment-maintenance',
      'offline': 'equipment-offline'
    };
    return map[status] || 'equipment-offline';
  }

  getEquipmentStatusLabel(status: string): string {
    const map: Record<string, string> = {
      'available': 'Disponible',
      'in-use': 'En uso',
      'maintenance': 'Mantenimiento',
      'offline': 'Fuera de servicio'
    };
    return map[status] || status;
  }

  /** Tiempo dentro del laboratorio */
  calculateStayTime(checkInTime: string): string {
    try {
      const start = new Date(checkInTime).getTime();
      const now = Date.now();
      const diffMin = Math.floor((now - start) / 60000);

      if (diffMin < 1) return 'Menos de 1 min';
      if (diffMin < 60) return `${diffMin} min`;

      const hours = Math.floor(diffMin / 60);
      if (hours < 24) return `${hours} h`;

      const days = Math.floor(hours / 24);
      return `${days} día(s)`;
    } catch {
      return 'Tiempo desconocido';
    }
  }
}
