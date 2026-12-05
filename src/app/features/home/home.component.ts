import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PortalApi } from '../../core/services/portal-api';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  styleUrl: './home.component.scss',
  template: `
    <div class="home-container">
      <section class="hero-banner">
        <div class="hero-overlay"></div>
        <div class="hero-content">
          <h1 class="hero-title">
            <span class="title-line">Xavierian</span>
            <span class="title-line">Aerospace</span>
            <span class="title-line">Engineering</span>
          </h1>
          <p class="hero-subtitle">
            Semillero de investigación aeroespacial de la Pontificia Universidad Javeriana.
          </p>
          <div class="hero-actions">
            <a [routerLink]="api.profile() ? '/portal' : '/login'" class="btn-primary">
              {{ api.profile() ? 'Abrir portal' : 'Iniciar sesión' }}
            </a>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class HomeComponent {
  readonly api = inject(PortalApi);
}
