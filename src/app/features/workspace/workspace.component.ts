import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { PortalApi } from '../../core/services/portal-api';
import { TasksView } from './tasks.view';
import { ProjectsView } from './projects.view';
import { ProfileView } from './profile.view';
import { ResourcesView } from './resources.view';
import { ActivityView } from './activity.view';
import { DocumentsView } from './documents.view';
import { LeadershipView } from './leadership.view';

@Component({
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TasksView, ProjectsView, ProfileView, ResourcesView, ActivityView, DocumentsView, LeadershipView],
  template: `
    @if (api.profile(); as profile) {
      <div class="workspace">
        <header><p>{{ profile.rango }}</p><h1>{{ label() }}</h1></header>
        <nav aria-label="Módulos del portal">
          @for (item of sections(); track item.path) {
            <a [routerLink]="item.path ? ['/portal', item.path] : ['/portal']"
              routerLinkActive="selected" [routerLinkActiveOptions]="{exact: !item.path}">{{ item.label }}</a>
          }
        </nav>
        @switch (section()) {
          @case ('tareas') { <xae-tasks /> }
          @case ('proyectos') { <xae-projects [scopeId]="id()" /> }
          @case ('integrantes') { <xae-projects mode="members" /> }
          @case ('perfil') { <xae-profile /> }
          @case ('inventario') { <xae-resources /> }
          @case ('documentos') { <xae-documents [initialScope]="id()" /> }
          @case ('liderazgo') { <xae-leadership /> }
          @case ('laboratorio') { <xae-activity mode="lab" /> }
          @case ('calendario') { <xae-activity mode="calendar" /> }
          @case ('lanzamientos') { <xae-activity mode="launches" /> }
          @case ('notificaciones') { <xae-activity mode="notices" /> }
          @default { <xae-activity /> }
        }
      </div>
    }
  `,
  styles: `
    .workspace { width:min(1280px,100%); margin:auto; padding:26px clamp(16px,4vw,40px) 56px; }
    header p { color:#a5b4ca; } header h1 { line-height:1.25; margin:0 0 18px; }
    nav { display:flex; flex-wrap:wrap; gap:7px; margin-bottom:24px; }
    nav a { padding:7px 11px; border:1px solid #414358; border-radius:5px; }
    nav a.selected { color:#0e232a; background:var(--color-accent-primary); border-color:transparent; }
  `,
})
export class WorkspaceComponent {
  readonly api = inject(PortalApi);
  private readonly route = toSignal(inject(ActivatedRoute).paramMap);
  readonly section = computed(() => this.route()?.get('section') ?? '');
  readonly id = computed(() => Number(this.route()?.get('id')) || null);
  readonly sections = computed(() => [
    { path: '', label: 'Resumen' }, { path: 'tareas', label: 'Tareas' },
    { path: 'proyectos', label: 'Proyectos' }, { path: 'documentos', label: 'Documentos' },
    { path: 'inventario', label: 'Inventario' }, { path: 'calendario', label: 'Calendario' },
    { path: 'laboratorio', label: 'Laboratorio' }, { path: 'integrantes', label: 'Integrantes' },
    { path: 'lanzamientos', label: 'Lanzamientos' }, { path: 'notificaciones', label: 'Notificaciones' },
    { path: 'liderazgo', label: this.api.profile()?.executive_overview ||
      this.api.profile()?.role === 'superuser' || this.api.profile()?.liderSubsistema ? 'Liderazgo' : 'Mis entregas' },
    { path: 'perfil', label: 'Perfil' },
  ]);
  readonly label = computed(() => this.sections().find(item => item.path === this.section())?.label ?? 'Portal');
}
