import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { PortalApi } from '../../core/services/portal-api';
import { TasksView } from './tasks.view';
import { ProjectsView } from './projects.view';
import { MembersView } from './members.view';
import { ProfileView } from './profile.view';
import { ResourcesView } from './resources.view';
import { ActivityView } from './activity.view';
import { DocumentsView } from './documents.view';
import { LeadershipView } from './leadership.view';

@Component({
  standalone: true,
  imports: [TasksView, ProjectsView, MembersView, ProfileView, ResourcesView, ActivityView, DocumentsView, LeadershipView],
  template: `
    @switch (section()) {
      @case ('proyectos') { <xae-projects [scopeId]="id()" /> }
      @case ('integrantes') { <xae-members /> }
      @default {
        @if (api.profile()) {
          @switch (section()) {
            @case ('tareas') { <xae-tasks /> }
            @case ('perfil') { <xae-profile /> }
            @case ('inventario') { <xae-resources /> }
            @case ('liderazgo') { <xae-leadership /> }
            @case ('laboratorio') { <xae-activity mode="lab" /> }
            @default {
              <div class="tasks-page">
                <header class="tasks-header"><h1 class="page-title">{{ label() }}</h1></header>
                @switch (section()) {
                  @case ('documentos') { <xae-documents [initialScope]="id()" /> }
                  @case ('calendario') { <xae-activity mode="calendar" /> }
                  @case ('lanzamientos') { <xae-activity mode="launches" /> }
                  @case ('notificaciones') { <xae-activity mode="notices" /> }
                  @default { <xae-activity /> }
                }
              </div>
            }
          }
        }
      }
    }
  `,
  styleUrl: '../tasks/tasks.component.scss',
})
export class WorkspaceComponent {
  readonly api = inject(PortalApi);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap);
  private readonly data = toSignal(this.route.data);
  readonly section = computed(() => this.data()?.['section'] ?? this.params()?.get('section') ?? '');
  readonly id = computed(() => Number(this.params()?.get('id')) || null);
  readonly labels: Readonly<Record<string, string>> = {
    documentos: 'Documentos', calendario: 'Calendario', lanzamientos: 'Lanzamientos', notificaciones: 'Notificaciones',
  };
  readonly label = computed(() => this.labels[this.section()] ?? 'Resumen del semillero');
}
