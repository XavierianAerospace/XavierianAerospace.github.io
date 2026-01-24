import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';

// Interfaces locales para el componente
interface PrinterInfo {
  id: number;
  name: string;
  model: string;
  status: 'available' | 'printing' | 'maintenance' | 'offline';
  location: string;
  maxPrintSize: string;
  materials: string[];
  currentJob?: {
    user: string;
    project: string;
    startTime: string;
    estimatedEnd: string;
    progress: number;
  };
}

interface PrinterReservation {
  id: number;
  date: string;
  time: string;
  userId: number;
  userName: string;
  projectName: string;
  material: string;
  estimatedHours: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

interface TimeSlotInfo {
  time: string;
  available: boolean;
  reservation?: PrinterReservation;
}

interface DaySchedule {
  date: Date;
  dateString: string;
  slots: TimeSlotInfo[];
}

@Component({
  selector: 'app-printer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './printer.component.html',
  styleUrl: './printer.component.scss'
})
export class PrinterComponent implements OnInit, OnDestroy {
  // Estado de la impresora
  printerInfo: PrinterInfo | null = null;

  // Calendario de reservas
  weekSchedule: DaySchedule[] = [];
  selectedSlot: TimeSlotInfo | null = null;
  selectedDate: Date | null = null;
  selectedDateString: string = '';

  // Formulario de reserva
  reservationForm = {
    projectName: '',
    description: '',
    estimatedTime: 2,
    material: 'PLA'
  };

  materials = ['PLA', 'PETG', 'ABS', 'TPU', 'Nylon'];

  isLoading: boolean = true;
  isSubmitting: boolean = false;
  errorMessage: string = '';

  private destroy$ = new Subject<void>();

  constructor(
    private apiService: ApiService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.loadPrinterData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadPrinterData(): void {
    this.isLoading = true;
    
    forkJoin({
      printer: this.apiService.getPrinterInfo(),
      reservations: this.apiService.getReservations()
    })
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: ({ printer, reservations }) => {
        this.printerInfo = printer;
        this.generateWeekSchedule(reservations);
      },
      error: (error) => {
        console.error('Error cargando info de impresora:', error);
        this.isLoading = false;
      }
    });
  }

  private generateWeekSchedule(reservations: PrinterReservation[]): void {
    const today = new Date();
    const timeSlots = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00'];

    this.weekSchedule = [];
    
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      const dateString = date.toISOString().split('T')[0];

      const slots: TimeSlotInfo[] = timeSlots.map(time => {
        const reservation = reservations.find(
          r => r.date === dateString && r.time === time
        );
        return {
          time,
          available: !reservation,
          reservation
        };
      });

      this.weekSchedule.push({ date, dateString, slots });
    }

    this.isLoading = false;
  }

  selectSlot(day: DaySchedule, slot: TimeSlotInfo): void {
    if (!slot.available) return;
    
    this.selectedDate = day.date;
    this.selectedDateString = day.dateString;
    this.selectedSlot = slot;
  }

  submitReservation(): void {
    this.errorMessage = '';
    
    if (!this.selectedSlot || !this.selectedDate) {
      this.errorMessage = 'Selecciona un horario disponible';
      return;
    }

    if (!this.reservationForm.projectName.trim()) {
      this.errorMessage = 'Ingresa el nombre del proyecto';
      return;
    }

    this.isSubmitting = true;

    const currentUser = this.authService.getCurrentUser();
    
    const reservationData = {
      date: this.selectedDateString,
      time: this.selectedSlot.time,
      userId: currentUser?.id || 0,
      userName: currentUser?.profile?.fullName || currentUser?.username || 'Usuario',
      projectName: this.reservationForm.projectName,
      material: this.reservationForm.material,
      estimatedHours: this.reservationForm.estimatedTime
    };

    this.apiService.createReservation(reservationData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (reservation) => {
          this.isSubmitting = false;
          
          // Marcar el slot como no disponible localmente
          if (this.selectedSlot) {
            this.selectedSlot.available = false;
            this.selectedSlot.reservation = reservation;
          }

          // Reset form
          this.selectedSlot = null;
          this.selectedDate = null;
          this.selectedDateString = '';
          this.reservationForm = {
            projectName: '',
            description: '',
            estimatedTime: 2,
            material: 'PLA'
          };
        },
        error: (error) => {
          this.isSubmitting = false;
          this.errorMessage = 'Error al crear la reserva';
          console.error('Error:', error);
        }
      });
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      'available': 'Disponible',
      'printing': 'Imprimiendo',
      'maintenance': 'En Mantenimiento',
      'offline': 'Fuera de línea'
    };
    return labels[status] || status;
  }

  getDayName(date: Date): string {
    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    return days[date.getDay()];
  }

  isToday(date: Date): boolean {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  }

  getSlotReservedBy(slot: TimeSlotInfo): string {
    return slot.reservation?.userName || 'Reservado';
  }
}
