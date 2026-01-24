/**
 * TasksComponent - Componente de Tareas del Usuario
  Muestra las tareas asignadas al usuario autenticado.
  Requiere autenticación (protegido por authGuard).
  Conectado con MockDataService para datos de desarrollo.

 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { User, Task, Project } from '../../core/models';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tasks.component.html',
  styleUrl: './tasks.component.scss'
})
export class TasksComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  tasks: Task[] = [];
  projects: Project[] = [];
  isLoading: boolean = true;

  private destroy$ = new Subject<void>();

  // Estadísticas
  stats = {
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0
  };

  constructor(
    private authService: AuthService,
    private apiService: ApiService
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        if (user) {
          this.loadTasks();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadTasks(): void {
    // Cargar tareas y proyectos del ApiService
    forkJoin({
      tasks: this.apiService.getAllTasks(),
      projects: this.apiService.getAllProjects()
    })
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: ({ tasks, projects }) => {
        this.projects = projects;
        // Para el demo, mostramos todas las tareas
        this.tasks = tasks;
        this.calculateStats();
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error cargando tareas:', error);
        this.isLoading = false;
      }
    });
  }

 //Obtiene el nombre del proyecto por su ID
  getProjectName(projectId: number): string {
    const project = this.projects.find(p => p.id === projectId);
    return project?.name || 'Proyecto desconocido';
  }

  private calculateStats(): void {
    this.stats = {
      total: this.tasks.length,
      pending: this.tasks.filter(t => t.status === 'todo').length,
      inProgress: this.tasks.filter(t => t.status === 'in_progress').length,
      completed: this.tasks.filter(t => t.status === 'done').length
    };
  }

  getStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      'todo': 'Pendiente',
      'in_progress': 'En Progreso',
      'review': 'En Revisión',
      'blocked': 'Bloqueada',
      'done': 'Completada',
      'cancelled': 'Cancelada'
    };
    return labels[status] || status;
  }

  getPriorityLabel(priority: string): string {
    const labels: Record<string, string> = {
      'low': 'Baja',
      'medium': 'Media',
      'high': 'Alta',
      'critical': 'Crítica'
    };
    return labels[priority] || priority;
  }

  getDaysRemaining(dueDate: string | undefined): number {
    if (!dueDate) return 0;
    const today = new Date();
    const due = new Date(dueDate);
    const diff = due.getTime() - today.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }


}
