import { Reveal } from '../../core/services/reveal';
import { Component, computed, OnInit, signal } from '@angular/core';
import { RecordQr } from './record-qr';
import { FormsModule } from '@angular/forms';
import { newRequest } from '../../core/services/portal-api';
import { Member, MemberView, Page, Scope, Task } from './workspace-data';
import { TaskEvidenceView } from './task-evidence.view';

@Component({
  selector: 'xae-tasks', standalone: true,
  imports: [Reveal, FormsModule, TaskEvidenceView, RecordQr],
  styleUrl: '../tasks/tasks.component.scss',
  template: `
    <div class="tasks-page">
    <header class="tasks-header">
      <h1 class="page-title">Mis tareas</h1>
      <p class="page-subtitle">Asignaciones y entregas del semillero</p>
    </header>
    <section class="stats-section" aria-label="Resumen de las tareas visibles">
      <div class="stat-card"><span class="stat-value">{{ rows().length }}</span><span class="stat-label">Visibles</span></div>
      <div class="stat-card pending"><span class="stat-value">{{ counts().pending }}</span><span class="stat-label">Pendientes</span></div>
      <div class="stat-card completed"><span class="stat-value">{{ counts().done }}</span><span class="stat-label">Completadas</span></div>
      <div class="stat-card"><span class="stat-value">{{ counts().overdue }}</span><span class="stat-label">Vencidas</span></div>
    </section>
    @if (error()) { <p class="portal-error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    <div xaeReveal class="portal-card portal-form">
      <div class="portal-grid">
        <label>Vista<select [(ngModel)]="view" [disabled]="loading()" (ngModelChange)="refresh()">
          <option value="mine">Asignadas a mí</option><option value="team">Del equipo</option>
        </select></label>
        <label>Estado<select [(ngModel)]="state" [disabled]="loading()" (ngModelChange)="refresh()">
          <option value="pendiente">Pendientes</option><option value="completada">Completadas</option><option value="">Todas</option>
        </select></label>
        <label>Apartado<select [(ngModel)]="scope" [disabled]="loading()" (ngModelChange)="refresh()">
          <option [ngValue]="null">Todos</option>
          @for (item of allScopes(); track item.id) { <option [ngValue]="item.id">{{ path(item) }}</option> }
        </select></label>
      </div>
      <div class="portal-actions">
        <button type="button" class="secondary" [disabled]="loading()" (click)="refresh()">Actualizar</button>
        @if (taskScopes().length || executive()) {
          <button type="button" [disabled]="loading()" (click)="toggleCreate()">Asignar tarea</button>
        }
      </div>
    </div>
    @if (creating()) {
      <form class="portal-form portal-card portal-editor" #draft="ngForm" (ngSubmit)="save()">
        <h2>Nueva tarea</h2>
        <label>Título<input name="title" required maxlength="150" [(ngModel)]="title"></label>
        <label>Descripción<textarea name="description" required maxlength="4000" [(ngModel)]="description"></textarea></label>
        <label>Apartado<select name="scope" [(ngModel)]="assignScope" [disabled]="loading()" (ngModelChange)="loadCandidates()">
          <option [ngValue]="null">Seleccionar</option>
          @for (item of taskScopes(); track item.id) { <option [ngValue]="item.id">{{ path(item) }}</option> }
          @if (executive()) { <option [ngValue]="0">General del semillero</option> }
        </select></label>
        <label>Persona responsable<select name="member" required [(ngModel)]="assignee">
          <option [ngValue]="null">Seleccionar</option>
          @for (person of candidates(); track person.id) { <option [ngValue]="person.id">{{ memberName(person) }}</option> }
        </select></label>
        <label>Tipo<select name="kind" [(ngModel)]="kind">
          <option value="general">General</option>
          @if (allowLab()) { <option value="laboratory">Bitácora de laboratorio</option> }
        </select></label>
        <label>Prioridad<select name="priority" [(ngModel)]="priority">
          <option value="!">Baja</option><option value="!!">Media</option><option value="!!!">Alta</option>
        </select></label>
        <label>Fecha límite<input type="date" name="due" required [(ngModel)]="due"></label>
        <button type="submit" [disabled]="loading() || draft.invalid || assignee === null || assignScope === null">Guardar tarea</button>
      </form>
    }
    @if (loading()) { <p role="status">Consultando tareas…</p> }
    <section class="tasks-section portal-stack">
      <header class="section-header"><h2 class="section-title">Tareas</h2><span class="task-count">{{ rows().length }}</span></header>
      <div class="tasks-list">
      @for (task of rows(); track task.id) {
<article class="task-card" [class.status-done]="task.estado === 'completada'" [class.status-todo]="task.estado === 'pendiente'">
          <div class="task-header">
            <span class="task-project">{{ task.project_path || 'General' }}</span>
            @if (priorities[task.urgencia]; as priority) {
              <span class="task-priority" [class]="'priority-' + priority.level">{{ priority.label }}</span>
            }
          </div>
          <h3 class="task-title">{{ task.titulo }}</h3>
          <p class="task-description">{{ task.descripcion }}</p>
          <div class="task-meta">
            <span class="meta-item">Delega {{ task.delegated_by_name || task.nombreCreador || 'Pendiente de registrar' }}</span>
            @for (person of task.task_responsables ?? []; track person.user_id) { <span class="meta-item">Responsable {{ person.name }}</span> }
          </div>
          <div class="task-footer">
            <span class="task-status" [class.status-done]="task.estado === 'completada'" [class.status-todo]="task.estado === 'pendiente'">{{ task.estado }}</span>
            <span class="task-due" [class.overdue]="task.estado === 'pendiente' && task.fecha && task.fecha < today">{{ task.fecha }}</span>
          </div>
          <div class="portal-actions">
            <xae-record-qr kind="task" [recordId]="task.id" [title]="task.titulo" />
            <button class="secondary" type="button" (click)="selected.set(selected() === task.id ? null : task.id)">Bitácora e informe</button>
            @if (task.estado === 'pendiente' && task.can_complete && task.task_kind !== 'laboratory') {
              <button class="secondary" type="button" [disabled]="loading()" (click)="complete(task)">Completar</button>
            }
          </div>
          @if (task.can_manage && task.estado === 'pendiente') {
            <details>
              <summary>Gestionar tarea</summary>
              <div class="portal-form">
                <label>Nueva fecha límite<input type="date" #date [value]="task.fecha"></label>
                <div class="portal-actions">
                  <button type="button" [disabled]="loading() || !date.value" (click)="reschedule(task, date.value)">Cambiar fecha</button>
                  <button type="button" class="secondary" (click)="openAssignment(task)">Cambiar responsable</button>
                </div>
                @if (editing() === task.id) {
                  <label>Persona responsable<select #person>
                    <option value="">Seleccionar</option>
                    @for (candidate of editCandidates(); track candidate.id) { <option [value]="candidate.id">{{ memberName(candidate) }}</option> }
                  </select></label>
                  <button type="button" [disabled]="loading()" (click)="assign(task, +person.value)">Confirmar delegación</button>
                }
                <details>
                  <summary>Eliminar tarea</summary>
                  <p>Confirma que quieres eliminar esta tarea de XAE.</p>
                  <button type="button" class="secondary" [disabled]="loading()" (click)="remove(task)">Confirmar eliminación</button>
                </details>
              </div>
            </details>
          }
          @if (selected() === task.id) { <xae-task-evidence xaeReveal [task]="task" (changed)="refresh()" /> }
        </article>
      } @empty {
        @if (!loading() && !error()) { <p class="empty-state">No hay tareas en esta selección.</p> }
      }
      </div>
      @if (more()) { <button type="button" class="secondary" [disabled]="loading()" (click)="loadMore()">Ver más</button> }
    </section>
    </div>
  `,
})
export class TasksView extends MemberView implements OnInit {
  readonly rows = signal<Task[]>([]);
  readonly today = this.localDay(new Date());
  readonly priorities: Record<string, { label: string; level: string }> = {
    '!': { label: 'Baja', level: 'low' }, '!!': { label: 'Media', level: 'medium' }, '!!!': { label: 'Alta', level: 'high' },
  };
  readonly counts = computed(() => {
    const pending = this.rows().filter(task => task.estado === 'pendiente');
    return {
      pending: pending.length,
      done: this.rows().filter(task => task.estado === 'completada').length,
      overdue: pending.filter(task => task.fecha && task.fecha < this.today).length,
    };
  });
  readonly allScopes = signal<Scope[]>([]);
  readonly candidates = signal<Member[]>([]);
  readonly editCandidates = signal<Member[]>([]);
  readonly more = signal(false);
  readonly creating = signal(false);
  readonly selected = signal<number | null>(null);
  readonly editing = signal<number | null>(null);
  view = 'mine';
  state = 'pendiente';
  scope: number | null = null;
  assignScope: number | null = null;
  assignee: number | null = null;
  title = '';
  description = '';
  priority = '!';
  kind = 'general';
  due = '';
  private request = newRequest();
  private pageGeneration = 0;
  private candidatesGeneration = 0;

  ngOnInit() {
    void this.run(async () => {
      const [scopes] = await Promise.all([this.scopes(), this.read(false)]);
      this.allScopes.set(scopes);
    });
  }

  executive() { return !!(this.api.profile()?.executive_overview || this.api.profile()?.role === 'superuser'); }
  taskScopes() { return this.allScopes().filter(s => s.can_create_task && (s.accepts_tasks || s.accepts_laboratory)); }
  allowLab() { return this.allScopes().some(s => s.id === this.assignScope && s.accepts_laboratory); }
  path(scope: Scope) {
    const result = [scope.name];
    let parent = scope.parent_id;
    for (let level = 0; parent && level < 12; level++) {
      const next = this.allScopes().find(s => s.id === parent);
      if (!next) break;
      result.unshift(next.name);
      parent = next.parent_id;
    }
    return result.join(' / ');
  }

  refresh() { void this.run(() => this.read(false)); }
  loadMore() { void this.run(() => this.read(true)); }

  private async read(append: boolean) {
    const mine = this.view === 'mine';
    const scope = this.scope;
    const generation = ++this.pageGeneration;
    const result = await this.api.rpc<Page<Task>>(mine ? 'xae_assigned_task_page' : scope ? 'xae_scope_task_page' : 'xae_task_page_v2', {
      ...(mine || scope ? { p_scope: scope } : {}), p_team: null,
      p_state: this.state || null, p_kind: null, p_after: append ? this.rows().at(-1)?.id : null,
    });
    if (generation !== this.pageGeneration) return;
    this.rows.set(append ? [...this.rows(), ...result.items] : result.items);
    this.more.set(result.more);
  }

  toggleCreate() {
    this.creating.update(value => !value);
    if (!this.creating()) return;
    this.assignScope = this.scope && this.taskScopes().some(s => s.id === this.scope) ? this.scope : null;
    if (this.assignScope !== null) void this.loadCandidates();
  }

  async loadCandidates() {
    this.assignee = null;
    this.kind = this.allowLab() && !this.allScopes().find(s => s.id === this.assignScope)?.accepts_tasks ? 'laboratory' : 'general';
    this.candidates.set([]);
    const generation = ++this.candidatesGeneration;
    if (this.assignScope === null) return;
    const scope = this.assignScope;
    await this.run(async () => {
      const people = scope === 0 ? await this.api.list<Member>('xae_directory', {}, 'id')
        : await this.api.list<Member>('xae_assignment_candidates', { p_scope: scope, p_team: null }, 'id');
      if (generation === this.candidatesGeneration) this.candidates.set(people);
    });
  }

  save() {
    void this.run(async () => {
      if (this.assignee === null || this.assignScope === null) return;
      await this.api.rpc('xae_create_task', {
        p_task: { titulo: this.title.trim(), descripcion: this.description.trim(), urgencia: this.priority,
          fecha: this.due, project_scope_id: this.assignScope || null, task_kind: this.kind,
          organization_wide: this.assignScope === 0, request_id: this.request },
        p_assignees: [this.assignee],
      });
      this.request = newRequest();
      this.title = ''; this.description = ''; this.due = '';
      this.creating.set(false);
      await this.read(false);
      this.notice.set('Tarea asignada.');
    });
  }

  complete(task: Task) { this.mutate('xae_complete_task', { p_task_id: task.id }); }
  remove(task: Task) { this.mutate('xae_delete_task', { p_task_id: task.id }); }
  reschedule(task: Task, due: string) { this.mutate('xae_reschedule_task', { p_task: task.id, p_due: due }); }
  assign(task: Task, person: number) {
    if (person > 0) this.mutate('xae_set_task_assignees', { p_task: task.id, p_people: [person] });
  }
  openAssignment(task: Task) {
    void this.run(async () => {
      const members = task.project_scope_id ? await this.api.list<Member>('xae_assignment_candidates', { p_scope: task.project_scope_id, p_team: null }, 'id')
        : await this.api.list<Member>('xae_directory', {}, 'id');
      this.editCandidates.set(members);
      this.editing.set(task.id);
    });
  }
  private mutate(name: string, args: Record<string, unknown>) {
    void this.run(async () => { await this.api.rpc(name, args); await this.read(false); this.notice.set('Tarea actualizada.'); });
  }
}
