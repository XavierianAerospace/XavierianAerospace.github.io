/**
 * HomeComponent - Página Principal
  Muestra:
  - Hero banner con información del semillero
  - Estadísticas dinámicas (proyectos, miembros, tareas)
  - Sección de bienvenida
  - Proyectos destacados con links a detalle

 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApiService } from '../../core/services/api.service';
import { Project, Member, Task } from '../../core/models';

interface Stat {
  value: string | number;
  label: string;
  icon?: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit, OnDestroy {
  // Estadísticas dinámicas
  stats: Stat[] = [
    { value: '...', label: 'Proyectos Activos' },
    { value: '...', label: 'Miembros del Equipo' },
    { value: '...', label: 'Tareas Completadas' },
    { value: '...', label: 'Proyectos Completados' }
  ];

  // Proyectos destacados
  featuredProjects: Project[] = [];

  // Estados
  isLoading = true;

  // Cleanup
  private destroy$ = new Subject<void>();

  constructor(private apiService: ApiService) {}

  ngOnInit(): void {
    this.loadHomeData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }


  private loadHomeData(): void {
    this.isLoading = true;

    forkJoin({
      projects: this.apiService.getAllProjects(),
      members: this.apiService.getMembers(),
      tasks: this.apiService.getAllTasks()
    })
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: ({ projects, members, tasks }) => {
        // Calcular estadísticas desde los datos
        const activeProjects = projects.filter(p => p.status === 'active').length;
        const completedProjects = projects.filter(p => p.status === 'completed').length;
        const completedTasks = tasks.filter((t: Task) => t.status === 'done').length;
        const activeMembers = members.filter((m: Member) => m.status === 'active').length;

        // Actualizar estadísticas con datos reales
        this.stats = [
          {
            value: activeProjects,
            label: 'Proyectos Activos'
          },
          {
            value: activeMembers,
            label: 'Miembros del Equipo'
          },
          {
            value: completedTasks,
            label: 'Tareas Completadas'
          },
          {
            value: completedProjects,
            label: 'Proyectos Completados'
          }
        ];

        // Obtener proyectos destacados (activos primero, máximo 3)
        this.featuredProjects = projects
          .filter(p => p.status === 'active' || p.status === 'completed')
          .sort((a, b) => {
            // Priorizar activos sobre completados
            if (a.status === 'active' && b.status !== 'active') return -1;
            if (b.status === 'active' && a.status !== 'active') return 1;
            // Luego por progreso descendente
            return (b.stats?.progress || 0) - (a.stats?.progress || 0);
          })
          .slice(0, 3);

        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading home data:', error);
        // Mantener valores por defecto en caso de error
        this.stats = [
          { value: '5+', label: 'Proyectos Activos' },
          { value: '8+', label: 'Miembros del Equipo' },
          { value: '20+', label: 'Tareas Completadas' },
          { value: '2+', label: 'Proyectos Completados' }
        ];
        this.isLoading = false;
      }
    });
  }


  getStatusLabel(status: string): string {
    const statusMap: Record<string, string> = {
      'proposal': 'PROPUESTA',
      'planning': 'PLANIFICACIÓN',
      'active': 'ACTIVO',
      'on_hold': 'EN PAUSA',
      'completed': 'COMPLETADO',
      'cancelled': 'CANCELADO'
    };
    return statusMap[status] || status.toUpperCase();
  }

 
  getStatusClass(status: string): string {
    return `status-${status}`;
  }


  truncateDescription(text: string, maxLength: number = 120): string {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength).trim() + '...';
  }
}
