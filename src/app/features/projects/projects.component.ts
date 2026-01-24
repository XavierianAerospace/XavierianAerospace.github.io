import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApiService } from '../../core/services/api.service';
import { Project } from '../../core/models';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './projects.component.html',
  styleUrl: './projects.component.scss'
})
export class ProjectsComponent implements OnInit, OnDestroy {
  // Lista de proyectos
  projects: Project[] = [];
  filteredProjects: Project[] = [];

  // Estados
  isLoading: boolean = true;
  errorMessage: string = '';

  // Filtros
  searchTerm: string = '';
  selectedStatus: string = 'all';
  selectedTag: string = 'all';

  // Opciones de filtros
  statuses = [
    { value: 'all', label: 'Todos los estados' },
    { value: 'active', label: 'Activos' },
    { value: 'completed', label: 'Completados' },
    { value: 'planning', label: 'En Planificación' },
    { value: 'on_hold', label: 'En Pausa' }
  ];

  // Tags disponibles (se extraen dinámicamente de los proyectos)
  availableTags: string[] = [];

  // Cleanup
  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private apiService: ApiService
  ) {}

  ngOnInit(): void {
    this.loadProjects();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Carga los proyectos desde el API
   */
  loadProjects(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.apiService.getAllProjects()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (projects) => {
          this.projects = projects;
          this.extractAvailableTags();
          this.applyFilters();
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading projects:', error);
          this.errorMessage = 'Error al cargar los proyectos';
          this.isLoading = false;
        }
      });
  }


  extractAvailableTags(): void {
    const tagsSet = new Set<string>();
    this.projects.forEach(project => {
      project.tags?.forEach(tag => tagsSet.add(tag));
    });
    this.availableTags = Array.from(tagsSet).sort();
  }

  // Aplica todos los filtros activos (generado por IA)
  applyFilters(): void {
    let result = [...this.projects];

    // Filtro por búsqueda (nombre, descripción, líder)
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase().trim();
      result = result.filter(project =>
        project.name.toLowerCase().includes(term) ||
        project.description.toLowerCase().includes(term) ||
        (project.lead && project.lead.toLowerCase().includes(term)) ||
        project.tags?.some(tag => tag.toLowerCase().includes(term))
      );
    }

    // Filtro por estado
    if (this.selectedStatus !== 'all') {
      result = result.filter(project => project.status === this.selectedStatus);
    }

    // Filtro por tag
    if (this.selectedTag !== 'all') {
      result = result.filter(project => project.tags?.includes(this.selectedTag));
    }

    this.filteredProjects = result;
  }


  onSearchChange(): void {
    this.applyFilters();
  }

  onStatusChange(): void {
    this.applyFilters();
  }

  onTagChange(): void {
    this.applyFilters();
  }


  clearFilters(): void {
    this.searchTerm = '';
    this.selectedStatus = 'all';
    this.selectedTag = 'all';
    this.applyFilters();
  }


  hasActiveFilters(): boolean {
    return this.searchTerm !== '' ||
           this.selectedStatus !== 'all' ||
           this.selectedTag !== 'all';
  }


  onProjectClick(project: Project): void {
    this.router.navigate(['/proyectos', project.id]);
  }


  getStatusLabel(status: string): string {
    const statusMap: { [key: string]: string } = {
      'active': 'ACTIVO',
      'completed': 'COMPLETADO',
      'pending': 'PENDIENTE',
      'inactive': 'INACTIVO'
    };
    return statusMap[status] || status.toUpperCase();
  }


  countByStatus(status: string): number {
    return this.projects.filter(p => p.status === status).length;
  }


  formatDate(dateStr?: string): string {
    if (!dateStr) return 'Sin fecha';
    const date = new Date(dateStr);
    return date.toLocaleDateString('es-CO', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }
}
