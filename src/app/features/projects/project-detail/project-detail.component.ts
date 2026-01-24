/**
 * ProjectDetailComponent - Vista Detallada de Proyecto
  Muestra información completa de un proyecto:
  - Descripción y estado
  - Progreso y estadísticas
  - Galería de imágenes
  - Miembros del proyecto
  - Tareas relacionadas
 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApiService } from '../../../core/services/api.service';
import { Project, Task, Member } from '../../../core/models';

@Component({
  selector: 'app-project-detail',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './project-detail.component.html',
  styleUrl: './project-detail.component.scss'
})
export class ProjectDetailComponent implements OnInit, OnDestroy {
  // Datos del proyecto
  project: Project | null = null;
  projectTasks: Task[] = [];
  projectMembers: Member[] = [];

  // Estados
  isLoading = true;
  errorMessage = '';

  // Galería de imágenes (placeholders para demo)
  galleryImages: GalleryImage[] = [];
  selectedImageIndex = 0;
  isGalleryOpen = false;

  // Cleanup
  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private apiService: ApiService
  ) {}

  ngOnInit(): void {
    // Obtener ID del proyecto de la URL
    const projectId = this.route.snapshot.paramMap.get('id');

    if (projectId) {
      this.loadProjectData(parseInt(projectId, 10));
    } else {
      this.errorMessage = 'ID de proyecto no válido';
      this.isLoading = false;
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Carga todos los datos del proyecto
  private loadProjectData(projectId: number): void {
    this.isLoading = true;
    this.errorMessage = '';

    // Cargar proyecto, tareas y miembros en paralelo
    forkJoin({
      project: this.apiService.getProjectById(projectId),
      tasks: this.apiService.getAllTasks(),
      members: this.apiService.getMembers()
    })
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: ({ project, tasks, members }) => {
        if (project) {
          this.project = project;
          // Filtrar tareas del proyecto
          this.projectTasks = tasks.filter((t: Task) => t.projectId === projectId);

          // Filtrar miembros que participan en este proyecto
          this.projectMembers = members.filter((m: Member) =>
            m.projects?.some(p =>
              p.toLowerCase().includes(project.name.toLowerCase().split(' ')[0])
            )
          );

          // Generar galería de imágenes placeholder
          this.generateGalleryImages(project);
        } else {
          this.errorMessage = 'Proyecto no encontrado';
        }
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading project:', error);
        this.errorMessage = 'Error al cargar el proyecto';
        this.isLoading = false;
      }
    });
  }

  // Genera imágenes de galería placeholder basadas en el proyecto (generado por IA)
  private generateGalleryImages(project: Project): void {
    // Imágenes placeholder basadas en el proyecto
    const baseImages = [
      {
        url: 'https://picsum.photos/seed/' + project.id + 'a/800/600',
        caption: 'Vista general del proyecto ' + project.name
      },
      {
        url: 'https://picsum.photos/seed/' + project.id + 'b/800/600',
        caption: 'Equipo de trabajo'
      },
      {
        url: 'https://picsum.photos/seed/' + project.id + 'c/800/600',
        caption: 'Componentes del sistema'
      },
      {
        url: 'https://picsum.photos/seed/' + project.id + 'd/800/600',
        caption: 'Pruebas y validación'
      }
    ];

    this.galleryImages = baseImages;
  }

  /**
   * Navega de vuelta a la lista de proyectos
   */
  goBack(): void {
    this.router.navigate(['/proyectos']);
  }

  /**
   * Obtiene el label del estado
   */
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

  // Obtiene la clase CSS del estado
  getStatusClass(status: string): string {
    const classMap: Record<string, string> = {
      'proposal': 'status-proposal',
      'planning': 'status-planning',
      'active': 'status-active',
      'on_hold': 'status-hold',
      'completed': 'status-completed',
      'cancelled': 'status-cancelled'
    };
    return classMap[status] || '';
  }

  /**
   * Formatea fecha para mostrar
   */
  formatDate(dateStr?: string): string {
    if (!dateStr) return 'Sin definir';
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-CO', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  // Obtiene el label del estado de tarea
  getTaskStatusLabel(status: string): string {
    const statusMap: Record<string, string> = {
      'todo': 'PENDIENTE',
      'in_progress': 'EN PROGRESO',
      'review': 'EN REVISIÓN',
      'blocked': 'BLOQUEADO',
      'done': 'COMPLETADO',
      'cancelled': 'CANCELADO'
    };
    return statusMap[status] || status.toUpperCase();
  }

  // Obtiene la clase CSS del estado de tarea
  getTaskStatusClass(status: string): string {
    const classMap: Record<string, string> = {
      'todo': 'task-todo',
      'in_progress': 'task-progress',
      'review': 'task-review',
      'blocked': 'task-blocked',
      'done': 'task-done',
      'cancelled': 'task-cancelled'
    };
    return classMap[status] || '';
  }

  // Obtiene la clase CSS de prioridad
  getPriorityClass(priority: string): string {
    const classMap: Record<string, string> = {
      'low': 'priority-low',
      'medium': 'priority-medium',
      'high': 'priority-high',
      'critical': 'priority-critical'
    };
    return classMap[priority] || '';
  }

  // Abre la galería en una imagen específica
  openGallery(index: number): void {
    this.selectedImageIndex = index;
    this.isGalleryOpen = true;
  }


  closeGallery(): void {
    this.isGalleryOpen = false;
  }


  prevImage(): void {
    this.selectedImageIndex =
      this.selectedImageIndex > 0
        ? this.selectedImageIndex - 1
        : this.galleryImages.length - 1;
  }


  nextImage(): void {
    this.selectedImageIndex =
      this.selectedImageIndex < this.galleryImages.length - 1
        ? this.selectedImageIndex + 1
        : 0;
  }



  onKeydown(event: KeyboardEvent): void {
    if (!this.isGalleryOpen) return;

    switch(event.key) {
      case 'Escape':
        this.closeGallery();
        break;
      case 'ArrowLeft':
        this.prevImage();
        break;
      case 'ArrowRight':
        this.nextImage();
        break;
    }
  }
}

// Interface para imágenes de galería
interface GalleryImage {
  url: string;
  caption: string;
}
