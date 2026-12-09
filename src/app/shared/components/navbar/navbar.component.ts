import { Component, computed, HostListener, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { PortalApi } from '../../../core/services/portal-api';

const publicLinks = [
  { label: 'Inicio', route: '/', exact: true },
  { label: 'Proyectos', route: '/proyectos', exact: false },
  { label: 'Integrantes', route: '/integrantes', exact: false },
];
const memberLinks = [
  { label: 'Mis Tareas', route: '/mis-tareas', exact: false },
  { label: 'Inventario', route: '/inventario', exact: false },
  { label: 'ActLab', route: '/actlab', exact: false },
];

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.scss',
})
export class NavbarComponent {
  private readonly api = inject(PortalApi);
  private readonly router = inject(Router);
  readonly user = this.api.profile;
  readonly menuOpen = signal(false);
  readonly accountOpen = signal(false);
  readonly name = computed(() => [this.user()?.nombre, this.user()?.apellidos].filter(Boolean).join(' '));
  readonly initials = computed(() => this.name().split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join('').toUpperCase());
  readonly main = computed(() => this.user() ? [...publicLinks, ...memberLinks] : publicLinks);
  readonly more = computed(() => [
    { label: 'Resumen', route: '/portal' },
    { label: 'Escanear QR', route: '/qr' },
    { label: 'Documentos', route: '/documentos' },
    { label: 'Calendario', route: '/calendario' },
    { label: 'Lanzamientos', route: '/lanzamientos' },
    { label: 'Notificaciones', route: '/notificaciones' },
    {
      label: this.user()?.executive_overview || this.user()?.role === 'superuser' || this.user()?.liderSubsistema
        ? 'Liderazgo' : 'Mis entregas',
      route: '/admin',
    },
  ]);

  constructor() { void this.api.initialize().catch(() => null); }

  @HostListener('document:keydown.escape')
  close() {
    this.menuOpen.set(false);
    this.accountOpen.set(false);
  }

  async logout() {
    this.close();
    try { await this.api.signOut(); }
    finally { await this.router.navigate(['/login'], { replaceUrl: true }); }
  }
}
