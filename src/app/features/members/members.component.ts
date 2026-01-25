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

  // Modal state
  selectedMember: Member | null = null;
  isModalOpen: boolean = false;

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
    this.setupKeyboardListener();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.removeKeyboardListener();
  }

  /**
   * Listener para la tecla ESC para cerrar el modal
   */
  private setupKeyboardListener(): void {
    document.addEventListener('keydown', this.handleKeyDown);
  }

  /**
   * Remueve el listener del teclado
   */
  private removeKeyboardListener(): void {
    document.removeEventListener('keydown', this.handleKeyDown);
  }

  /**
   * Maneja el evento de tecla presionada
   */
  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && this.isModalOpen) {
      this.closeModal();
    }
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
   * Abre el modal con la información del miembro
   */
  onMemberClick(member: Member): void {
    this.selectedMember = member;
    this.isModalOpen = true;
    // Prevenir scroll del body cuando el modal está abierto
    document.body.style.overflow = 'hidden';
  }

  /**
   * Cierra el modal
   */
  closeModal(): void {
    this.isModalOpen = false;
    this.selectedMember = null;
    // Restaurar scroll del body
    document.body.style.overflow = '';
  }

  /**
   * Cierra el modal si se hace click en el backdrop
   */
  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.closeModal();
    }
  }

  /**
   * Handler para click en enlace social
   */
  onSocialClick(event: Event, url: string): void {
    event.stopPropagation();
    window.open(url, '_blank');
  }
}