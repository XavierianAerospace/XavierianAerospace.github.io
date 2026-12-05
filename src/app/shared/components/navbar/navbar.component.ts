import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PortalApi } from '../../../core/services/portal-api';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav aria-label="Navegación principal" class="portal-nav">
      <a routerLink="/" class="brand"><img src="assets/images/logo.svg" alt="" width="32" height="32"> XAE</a>
      <div>
        @if (api.profile()) {
          <a routerLink="/portal">Portal</a>
          <a routerLink="/portal/perfil">Perfil</a>
          <button type="button" class="secondary" (click)="logout()">Cerrar sesión</button>
        } @else {
          <a routerLink="/login" class="portal-button">Iniciar sesión</a>
        }
      </div>
    </nav>
  `,
  styles: `
    nav, nav div, .brand { display:flex; align-items:center; gap:clamp(10px, 2.5vw, 24px); flex-wrap:wrap; }
    nav { justify-content:space-between; padding:12px clamp(16px,5vw,64px);
      border-bottom:1px solid var(--color-border); background:var(--color-bg-primary); }
    .brand { font-size:1.25rem; color:var(--color-accent-primary); }
  `,
})
export class NavbarComponent {
  readonly api = inject(PortalApi);
  private readonly router = inject(Router);
  constructor() { void this.api.initialize().catch(() => null); }

  async logout() {
    try { await this.api.signOut(); }
    finally { await this.router.navigate(['/login'], { replaceUrl: true }); }
  }
}
