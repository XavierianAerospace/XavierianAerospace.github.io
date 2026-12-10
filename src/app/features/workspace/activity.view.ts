import { Reveal } from '../../core/services/reveal';
import { LabMark } from '../../shared/components/lab-mark';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { newRequest } from '../../core/services/portal-api';
import { MemberView, Page, Scope, Task } from './workspace-data';
import { Launch, LaunchBoard } from './launch-board';

interface Presence { id: number; nombre: string }
interface Appointment { id: string; title: string; scope: number | null; start: string; end: string; all_day: boolean; location: string; version: string; can_edit: boolean }
interface Calendar { configured: boolean; manage_general: boolean; scope_ids: number[]; events: Appointment[] }
interface Notice { id: number; task_id: number; title: string; kind: string; due: string; read_at?: string }
@Component({
  selector: 'xae-activity', standalone: true, imports: [Reveal, LabMark, DatePipe, FormsModule, NgTemplateOutlet, RouterLink, LaunchBoard],
  styleUrl: '../actlab/actlab.component.scss',
  template: `
    @if (mode() === 'lab') {
      <div class="actlab-container">
        <header class="actlab-header"><h1 class="actlab-title">ActLab</h1></header>
        <div class="actlab-content">
          <ng-container [ngTemplateOutlet]="feedback" />
          <section class="lab-status-card">
            <div class="status-header">
              @if (attendance(); as marker) {
                <span aria-hidden="true" class="lab-signal" [class.active]="marker.inside"></span>
              }
              <div class="status-info">
              <h2 class="status-title">Actividad del laboratorio</h2>
              @if (attendance(); as marker) {
                <p class="status-location">{{ marker.inside ? 'Tu entrada está activa' : 'Estás fuera del laboratorio' }}</p>
              }
            </div></div>
            <ng-container [ngTemplateOutlet]="attendanceActions" />
          </section>
          <section xaeReveal class="active-members-section">
            <h2 class="section-title">Integrantes en el laboratorio</h2>
            <div class="members-grid">
              @for (member of presence(); track member.id) {
                <article class="member-card"><strong class="member-name">{{ member.nombre }}</strong></article>
              } @empty {
                @if (!loading() && !error()) { <p class="no-members">No hay entradas activas.</p> }
              }
            </div>
          </section>
        </div>
      </div>
    }
    <ng-template #feedback>
    @if (error()) { <p class="portal-error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    @if (loading()) { <p role="status">Actualizando…</p> }
    </ng-template>
    @if (mode() !== 'lab') { <ng-container [ngTemplateOutlet]="feedback" /> }
    @if (mode() === 'home') {
      <div class="portal-grid">
        @if (mode() === 'home') {
          <article class="portal-card"><h2>Mis pendientes</h2>
            <ul class="portal-list">
              @for (task of tasks(); track task.id) { <li>{{ task.titulo }} · {{ task.fecha }}</li> }
              @empty { @if (!loading()) { <li>No tienes pendientes en esta selección.</li> } }
            </ul><a routerLink="/mis-tareas">Abrir tareas</a>
          </article>
        }
        <article class="portal-card"><h2>En el laboratorio</h2>
          <ul class="portal-list">
            @for (member of presence(); track member.id) { <li>{{ member.nombre }}</li> }
            @empty { @if (!loading()) { <li>No hay entradas activas.</li> } }
          </ul>
          @if (attendance(); as marker) { <p>{{ marker.inside ? 'Tu entrada está activa' : 'Estás fuera del laboratorio' }}</p> }
          <ng-container [ngTemplateOutlet]="attendanceActions" />
        </article>
      </div>
    }
    <ng-template #attendanceActions><xae-lab-mark (marked)="refreshPresence()" /></ng-template>
    @if (mode() === 'home' || mode() === 'launches') {
      @if (launchError()) { <p role="alert" class="portal-error">{{ launchError() }}</p> }
      @if (visibleLaunches(); as visible) {
        @if (visible.length) {
          <xae-launch-board [launches]="visible" [todayOnly]="mode() === 'home'" />
        } @else if (!loading() && !launchError()) {
          <section class="portal-card portal-stack" aria-label="Lanzamientos">
            <p>{{ mode() === 'home' ? 'Hoy no hay lanzamientos con fecha confirmada.' : 'No hay lanzamientos en la agenda.' }}</p>
            @if (mode() === 'home') { <a routerLink="/lanzamientos">Ver lanzamientos mundiales</a> }
          </section>
        }
      }
    }
    @if (mode() === 'calendar') {
      <div xaeReveal class="portal-card portal-form">
        <label>Mes<input type="month" [(ngModel)]="month" (ngModelChange)="refresh()" [disabled]="loading()"></label>
        @if (calendar()?.configured && (calendar()?.manage_general || calendar()?.scope_ids?.length)) {
          <button type="button" (click)="edit()">Agregar evento</button>
        }
        @if (calendar() && !calendar()?.configured) { <p>El calendario de Outlook aún no está conectado.</p> }
      </div>
      <article class="portal-card portal-stack">
        <h2>Mis fechas límite</h2>
        <ul class="portal-list">
          @for (task of calendarTasks(); track task.id) {
            <li><strong>{{ task.fecha }}</strong> · {{ task.titulo }}</li>
          } @empty { @if (!loading()) { <li>No hay pendientes con fecha límite este mes.</li> } }
        </ul>
        <a routerLink="/mis-tareas">Abrir tareas</a>
      </article>
      <div class="portal-grid portal-stack">
        @for (event of calendar()?.events ?? []; track event.id) {
          <article class="portal-card"><h2>{{ event.title }}</h2>
            <p>{{ event.start | date:'medium' }} a {{ event.end | date:'medium' }}</p><p>{{ event.location }}</p>
            @if (event.can_edit) { <button type="button" class="secondary" (click)="edit(event)">Editar evento</button> }
          </article>
        } @empty { @if (calendar()?.configured) { <p>No hay eventos en este mes.</p> } }
      </div>
      @if (editing()) {
        <form class="portal-card portal-form portal-editor" #form="ngForm" (ngSubmit)="save()">
          <label>Título<input name="title" required maxlength="150" [(ngModel)]="title"></label>
          <label>Ubicación<input name="location" maxlength="180" [(ngModel)]="location"></label>
          <label>Apartado<select name="scope" [(ngModel)]="scope">
            @if (calendar()?.manage_general) { <option [ngValue]="null">General</option> }
            @for (item of calendarScopes(); track item.id) { <option [ngValue]="item.id">{{ item.name }}</option> }
          </select></label>
          <label>Inicio en hora de Bogotá<input type="datetime-local" name="start" required [(ngModel)]="start"></label>
          <label>Fin en hora de Bogotá<input type="datetime-local" name="end" required [(ngModel)]="end"></label>
          <label class="check"><input type="checkbox" name="all" [(ngModel)]="allDay">Todo el día</label>
          <button type="submit" [disabled]="loading() || form.invalid">Guardar evento</button>
          <button type="button" class="secondary" (click)="editing.set(false)">Cancelar</button>
        </form>
      }
    }
    @if (mode() === 'notices') {
      <button type="button" class="secondary" [disabled]="loading()" (click)="refresh()">Actualizar</button>
      <ul class="portal-card portal-list portal-stack">
        @for (item of notices(); track item.id) {
          <li><strong>{{ item.title }}</strong><p>{{ item.due }}</p>
            @if (!item.read_at) { <button type="button" class="secondary" [disabled]="loading()" (click)="read(item)">Marcar como leída</button> }
          </li>
        } @empty { @if (!loading() && !error()) { <li>No hay notificaciones.</li> } }
      </ul>
      @if (noticeMore()) { <button type="button" class="secondary" (click)="nextNotices()">Ver anteriores</button> }
    }
  `,
})
export class ActivityView extends MemberView implements OnInit {
  readonly mode = input('home');
  readonly tasks = signal<Task[]>([]);
  readonly presence = signal<Presence[]>([]);
  readonly attendance = signal<{ inside: boolean } | null>(null);
  readonly launches = signal<Launch[]>([]);
  readonly launchError = signal('');
  readonly calendar = signal<Calendar | null>(null);
  readonly notices = signal<Notice[]>([]);
  readonly noticeMore = signal(false);
  readonly calendarScopes = signal<Scope[]>([]);
  private readonly assignedDeadlines = signal<Task[] | null>(null);
  readonly editing = signal(false);
  private event?: Appointment;
  private request = newRequest();
  month = this.localDay(new Date()).slice(0, 7);
  scope: number | null = null;
  title = '';
  location = '';
  start = '';
  end = '';
  allDay = false;

  ngOnInit() { this.refresh(); }
  refresh() {
    void this.run(async () => {
      const mode = this.mode();
      if (mode === 'calendar') {
        await Promise.all([this.readCalendar(), this.readDeadlines()]);
        return;
      }
      if (mode === 'notices') return this.readNotices(false);
      const jobs: Promise<unknown>[] = [];
      if (mode === 'home' || mode === 'lab') jobs.push(this.readPresence());
      if (mode === 'home') jobs.push(this.api.rpc<Page<Task>>('xae_assigned_task_page', {
        p_scope: null, p_team: null, p_state: 'pendiente', p_kind: null, p_after: null,
      }).then(result => this.tasks.set(result.items.slice(0, 5))));
      if (mode === 'home' || mode === 'launches') jobs.push(this.readLaunches());
      await Promise.all(jobs);
    });
  }
  private async readLaunches() {
    this.launchError.set('');
    try {
      const feed = await this.api.functions<{ launches: Launch[] }>('public-launch-feed', {});
      this.launches.set(feed.launches);
    } catch (error) { this.launchError.set((error as Error).message); }
  }
  visibleLaunches() {
    return this.mode() === 'home'
      ? this.launches().filter(item => this.includesDay(item) && new Date(item.net).toDateString() === new Date().toDateString())
      : this.launches();
  }
  includesDay(item: Launch) { return ['MIN', 'HR', 'DAY'].includes(item.precision ?? ''); }
  private async readPresence() {
    const [presence, attendance] = await Promise.all([
      this.api.list<Presence>('xae_lab_members_today', {}, 'id'),
      this.api.rpc<{ inside: boolean }>('xae_my_lab_attendance'),
    ]);
    this.presence.set(presence); this.attendance.set(attendance);
  }
  refreshPresence() { void this.run(() => this.readPresence()); }
  private async readCalendar() {
    const result = await this.api.functions<Calendar>('organization-calendar', { action: 'list', month: this.month });
    this.calendar.set(result);
  }
  private async readDeadlines() {
    if (this.assignedDeadlines()) return;
    const rows: Task[] = [];
    let last: number | null = null;
    while (true) {
      const page: Page<Task> = await this.api.rpc('xae_assigned_task_page', {
        p_scope: null, p_team: null, p_state: 'pendiente', p_kind: null, p_after: last,
      });
      rows.push(...page.items);
      if (!page.more || !page.items.length) break;
      last = page.items[page.items.length - 1].id;
    }
    this.assignedDeadlines.set(rows);
  }
  calendarTasks() {
    return (this.assignedDeadlines() ?? []).filter(task => task.fecha.startsWith(this.month))
      .sort((a, b) => a.fecha.localeCompare(b.fecha));
  }
  edit(event?: Appointment) {
    void this.run(async () => {
      const access = this.calendar()!;
      if (!this.calendarScopes().length) {
        this.calendarScopes.set((await this.scopes()).filter(scope => access.scope_ids.includes(scope.id)));
      }
      this.event = event; this.request = newRequest(); this.title = event?.title ?? ''; this.location = event?.location ?? '';
      this.scope = event?.scope ?? (access.manage_general ? null : this.calendarScopes()[0]?.id ?? null);
      this.start = event?.start ? this.bogotaTime(event.start) : ''; this.end = event?.end ? this.bogotaTime(event.end) : '';
      this.allDay = event?.all_day ?? false;
      this.editing.set(true);
    });
  }
  private bogotaTime(value: string) {
    const date = new Date(value);
    return `${this.localDay(date)}T${new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(date)}`;
  }
  save() {
    void this.run(async () => {
      if (this.end <= this.start) throw new Error('El fin debe ser posterior al inicio.');
      await this.api.functions('organization-calendar', {
        action: this.event ? 'edit' : 'create', scope: this.scope, title: this.title.trim(), location: this.location.trim(),
        start: this.start.length === 16 ? this.start + ':00' : this.start,
        end: this.end.length === 16 ? this.end + ':00' : this.end,
        all_day: this.allDay,
        ...(this.event ? { id: this.event.id, version: this.event.version } : { request_id: this.request }),
      });
      this.editing.set(false);
      await this.readCalendar();
    });
  }
  private async readNotices(append: boolean) {
    const result = await this.api.rpc<Notice[]>('xae_task_notices', { p_before: append ? this.notices().at(-1)?.id : null });
    this.notices.set(append ? [...this.notices(), ...result] : result);
    this.noticeMore.set(result.length === 40);
  }
  nextNotices() { void this.run(() => this.readNotices(true)); }
  read(item: Notice) {
    void this.run(async () => {
      await this.api.rpc('xae_read_task_notice', { p_notice: item.id });
      this.notices.update(list => list.map(notice => notice.id === item.id ? { ...notice, read_at: new Date().toISOString() } : notice));
    });
  }
}
