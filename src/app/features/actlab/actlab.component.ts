/**
 * ActLab Component - Estado del Laboratorio
 * Componente para mostrar:
 * - Si el laboratorio está abierto o cerrado
 * - Miembros activos en el laboratorio
 * - Estado de equipos
 * - Hora de entrada y proyecto en el que están trabajando
 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil, interval } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { LaboratoryStatus, ActiveMember, EquipmentStatus } from '../../core/models';

@Component({
  selector: 'app-actlab',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './actlab.component.html',
  styleUrl: './actlab.component.scss'
})
export class ActLabComponent implements OnInit, OnDestroy {
  // Estado del laboratorio
  labStatus: LaboratoryStatus | null = null;
  isLoading: boolean = true;
  errorMessage: string = '';

  // Usuario actual
  isAuthenticated = false;

  // Para limpiar subscripciones
  private destroy$ = new Subject<void>();

  // Hora actual para actualización dinámica
  currentTime: string = '';

  constructor(
    private apiService: ApiService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    // Verificar autenticación
    this.authService.isAuthenticated$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isAuth => {
        this.isAuthenticated = isAuth;
        if (isAuth) {
          this.loadLaboratoryStatus();
          // Actualizar cada 30 segundos
          interval(30000)
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => this.loadLaboratoryStatus());
        }
      });

    // Actualizar hora cada segundo
    interval(1000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.currentTime = new Date().toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        });
      });

    this.currentTime = new Date().toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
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
        next: (data: any) => {
          this.labStatus = data;
          this.isLoading = false;
        },
        error: (error: any) => {
          console.error('Error loading laboratory status:', error);
          this.errorMessage = 'No se pudo cargar el estado del laboratorio';
          this.isLoading = false;
        }
      });
  }

  // Obtener estado de capacidad del laboratorio
  getCapacityPercentage(): number {
    if (!this.labStatus) return 0;
    return Math.round((this.labStatus.currentCapacity / this.labStatus.maxCapacity) * 100);
  }

  // Obtener clase CSS para el estado del laboratorio
  getLabStatusClass(): string {
    if (!this.labStatus) return 'lab-closed';
    return this.labStatus.isOpen ? 'lab-open' : 'lab-closed';
  }

  // Obtener clase CSS para el icono de estado
  getStatusIconClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      'active': 'status-active',
      'idle': 'status-idle',
      'away': 'status-away'
    };
    return statusMap[status] || 'status-idle';
  }

  // Obtener clase CSS para el estado del equipo
  getEquipmentStatusClass(status: string): string {
    const statusMap: { [key: string]: string } = {
      'available': 'equipment-available',
      'in-use': 'equipment-in-use',
      'maintenance': 'equipment-maintenance',
      'offline': 'equipment-offline'
    };
    return statusMap[status] || 'equipment-offline';
  }

  // Obtener etiqueta de estado del equipo
  getEquipmentStatusLabel(status: string): string {
    const statusMap: { [key: string]: string } = {
      'available': 'Disponible',
      'in-use': 'En uso',
      'maintenance': 'Mantenimiento',
      'offline': 'Desconectado'
    };
    return statusMap[status] || status;
  }

  // Obtener etiqueta de estado del miembro
  getMemberStatusLabel(status: string): string {
    const statusMap: { [key: string]: string } = {
      'active': 'Activo',
      'idle': 'Inactivo',
      'away': 'Ausente'
    };
    return statusMap[status] || status;
  }

  // Calcular tiempo de permanencia
  calculateStayTime(checkInTime: string): string {
    try {
      const checkIn = new Date(checkInTime);
      const now = new Date();
      const diffMs = now.getTime() - checkIn.getTime();
      const diffMins = Math.floor(diffMs / 60000);

      if (diffMins < 1) return 'Hace menos de 1 min';
      if (diffMins === 1) return 'Hace 1 min';
      if (diffMins < 60) return `Hace ${diffMins} min`;

      const diffHours = Math.floor(diffMins / 60);
      if (diffHours === 1) return 'Hace 1 hora';
      if (diffHours < 24) return `Hace ${diffHours} horas`;

      const diffDays = Math.floor(diffHours / 24);
      if (diffDays === 1) return 'Ayer';
      return `Hace ${diffDays} días`;
    } catch {
      return 'Tiempo desconocido';
    }
  }
}
