import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApiService } from '../../core/services/api.service';
import { Member } from '../../core/models';

@Component({
  selector: 'app-members',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './members.component.html',
  styleUrl: './members.component.scss'
})
export class MembersComponent implements OnInit, OnDestroy {
  members: Member[] = [];
  filteredMembers: Member[] = [];
  isLoading: boolean = true;
  errorMessage: string = '';

  // Filtros
  searchTerm: string = '';
  selectedRole: string = 'all';
  selectedExpertise: string = 'all';

  // Lista de roles para el filtro
  roles = [
    { value: 'all', label: 'Todos los roles' },
    { value: 'admin', label: 'Administrador' },
    { value: 'leader', label: 'Líder de Proyecto' },
    { value: 'member', label: 'Miembro' },
    { value: 'collaborator', label: 'Colaborador' }
  ];

  // Lista de áreas de expertise (se genera dinámicamente)
  expertiseAreas: string[] = [];

  // Cleanup
  private destroy$ = new Subject<void>();

  constructor(private apiService: ApiService) {}

  ngOnInit(): void {
    this.loadMembers();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Carga los miembros desde el API
   */
  loadMembers(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.apiService.getMembers()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (members) => {
          this.members = members;
          this.extractExpertiseAreas();
          this.applyFilters();
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading members:', error);
          this.errorMessage = 'Error al cargar los integrantes';
          this.isLoading = false;
        }
      });
  }

  /**
   * Extrae las áreas de expertise únicas de todos los miembros
   */
  extractExpertiseAreas(): void {
    const areas = new Set<string>();
    this.members.forEach(member => {
      member.expertise.forEach(exp => areas.add(exp));
    });
    this.expertiseAreas = Array.from(areas).sort();
  }

  /**
   * Aplica los filtros de búsqueda, rol y expertise
   */
  applyFilters(): void {
    this.filteredMembers = this.members.filter(member => {
      // Filtro por búsqueda de texto
      const matchesSearch = this.searchTerm === '' ||
        member.fullName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        member.username.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        member.bio?.toLowerCase().includes(this.searchTerm.toLowerCase());

      // Filtro por rol
      const matchesRole = this.selectedRole === 'all' || member.role === this.selectedRole;

      // Filtro por expertise
      const matchesExpertise = this.selectedExpertise === 'all' ||
        member.expertise.includes(this.selectedExpertise);

      return matchesSearch && matchesRole && matchesExpertise;
    });
  }

  /**
   * Handler para cambios en la búsqueda
   */
  onSearchChange(): void {
    this.applyFilters();
  }

  /**
   * Handler para cambios en el filtro de rol
   */
  onRoleChange(): void {
    this.applyFilters();
  }

  /**
   * Handler para cambios en el filtro de expertise
   */
  onExpertiseChange(): void {
    this.applyFilters();
  }

  /**
   * Limpia todos los filtros
   */
  clearFilters(): void {
    this.searchTerm = '';
    this.selectedRole = 'all';
    this.selectedExpertise = 'all';
    this.applyFilters();
  }

  /**
   * Obtiene el label del rol para mostrar
   */
  getRoleLabel(role: string): string {
    const roleMap: { [key: string]: string } = {
      'admin': 'Administrador',
      'leader': 'Líder',
      'member': 'Miembro',
      'collaborator': 'Colaborador'
    };
    return roleMap[role] || role;
  }

  /**
   * Obtiene el status formateado para el CardComponent
   */
  getMemberStatus(member: Member): 'active' | 'inactive' | 'completed' | 'pending' {
    return member.status === 'active' ? 'active' : 'inactive';
  }

  /**
   * Obtiene las iniciales del nombre para el avatar placeholder
   */
  getInitials(fullName: string): string {
    return fullName
      .split(' ')
      .map(n => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }

  /**
   * Cuenta miembros por estado
   */
  countByStatus(status: string): number {
    return this.members.filter(m => m.status === status).length;
  }

  /**
   * Cuenta miembros por rol
   */
  countByRole(role: string): number {
    return this.members.filter(m => m.role === role).length;
  }

  /**
   * Handler para click en un miembro
   */
  onMemberClick(member: Member): void {
    // TODO: Implementar navegación al perfil del miembro
    console.log('Miembro seleccionado:', member);
  }

  /**
   * Handler para click en enlace social
   */
  onSocialClick(event: Event, url: string): void {
    event.stopPropagation();
    window.open(url, '_blank');
  }
}
