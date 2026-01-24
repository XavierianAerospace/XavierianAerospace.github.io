/**
 * NavbarComponent - Barra de Navegación Principal
  Componente de navegación con:
  - Menú principal con rutas
  - Estado de autenticación (login/logout)
  - Información del usuario logueado
  - Menú móvil responsive
  - Indicador de estado del servidor

 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { User } from '../../../core/models';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss'
})
export class NavbarComponent implements OnInit, OnDestroy {
  // Estado del menú móvil
  menuOpen = false;

  // Estado de autenticación
  isAuthenticated = false;
  currentUser: User | null = null;

  // Estado del dropdown de usuario
  userDropdownOpen = false;

  // Para cleanup de subscripciones
  private destroy$ = new Subject<void>();

  // Items del menú público
  publicMenuItems = [
    { label: 'Inicio', route: '/', exact: true },
    { label: 'Proyectos', route: '/proyectos', exact: false },
    { label: 'Integrantes', route: '/integrantes', exact: false }
  ];

  // Items del menú para usuarios autenticados
  privateMenuItems = [
    { label: 'Mis Tareas', route: '/mis-tareas', exact: false },
    { label: 'Impresora 3D', route: '/impresora3d', exact: false },
    { label: 'ActLab', route: '/actlab', exact: false }
  ];

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Suscribirse al estado de autenticación
    this.authService.isAuthenticated$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isAuth => {
        this.isAuthenticated = isAuth;
      });

    // Suscribirse al usuario actual
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Obtiene los items del menú según estado de autenticación
  get menuItems() {
    if (this.isAuthenticated) {
      return [...this.publicMenuItems, ...this.privateMenuItems];
    }
    return this.publicMenuItems;
  }

  // Toggle del menú móvil
  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
    // Cerrar dropdown de usuario si está abierto
    if (this.menuOpen) {
      this.userDropdownOpen = false;
    }
  }

  // Cierra el menú móvil
  closeMenu(): void {
    this.menuOpen = false;
  }

  // Toggle del dropdown de usuario
  toggleUserDropdown(): void {
    this.userDropdownOpen = !this.userDropdownOpen;
  }

  // Cierra el dropdown de usuario
  closeUserDropdown(): void {
    this.userDropdownOpen = false;
  }


  goToLogin(): void {
    this.closeMenu();
    this.router.navigate(['/login']);
  }

  goToRegister(): void {
    this.closeMenu();
    this.router.navigate(['/registro']);
  }

  goToProfile(): void {
    this.closeUserDropdown();
    this.closeMenu();
    this.router.navigate(['/perfil']);
  }

  logout(): void {
    this.closeUserDropdown();
    this.closeMenu();
    this.authService.logout(true);
  }


  getUserDisplayName(): string {
    if (!this.currentUser) return 'Usuario';
    return this.currentUser.profile?.fullName ||
           this.currentUser.username ||
           'Usuario';
  }


  getUserInitials(): string {
    const name = this.getUserDisplayName();
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  }


  getUserAvatar(): string | null {
    return this.currentUser?.profile?.avatarUrl || null;
  }


  getUserRole(): string {
    if (!this.currentUser) return '';
    const roles: { [key: string]: string } = {
      'admin': 'Administrador',
      'leader': 'Líder de Proyecto',
      'member': 'Miembro',
      'collaborator': 'Colaborador'
    };
    return roles[this.currentUser.role] || this.currentUser.role;
  }
}
