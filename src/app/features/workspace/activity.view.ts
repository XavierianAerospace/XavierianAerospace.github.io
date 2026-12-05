import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, inject, DestroyRef, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { newRequest } from '../../core/services/portal-api';
import { MemberView, Page, Scope, Task } from './workspace-data';

interface Presence { id: number; nombre: string }
interface Launch { id: string; code: string; net: string; precision?: string; name?: string; provider?: string; rocket?: string;
  provider_logo?: string; rocket_image?: string; purpose?: string; status?: string; location?: string }
interface Appointment { id: string; title: string; scope: number | null; start: string; end: string; all_day: boolean; location: string; version: string; can_edit: boolean }
interface Calendar { configured: boolean; manage_general: boolean; scope_ids: number[]; events: Appointment[] }
interface Notice { id: number; task_id: number; title: string; kind: string; due: string; read_at?: string }
type NfcReader = EventTarget & { scan(options: { signal: AbortSignal }): Promise<void> };
type NfcRecord = { recordType: string; encoding?: string; data?: DataView };

@Component({
  selector: 'xae-activity', standalone: true, imports: [DatePipe, FormsModule, NgTemplateOutlet, RouterLink],
  styleUrl: '../actlab/actlab.component.scss',
  template: `
    @if (mode() === 'lab') {
      <div class="actlab-container">
        <header class="actlab-header"><h1 class="actlab-title">ActLab</h1></header>
        <div class="actlab-content">
          <ng-container [ngTemplateOutlet]="feedback" />
          <section class="lab-status-card">
            <div class="status-header"><div class="status-info">
              <h2 class="status-title">Actividad del laboratorio</h2>
              @if (attendance(); as marker) {
                <p class="status-location">{{ marker.inside ? 'Tu entrada está activa' : 'Estás fuera del laboratorio' }}</p>
              }
            </div></div>
            <ng-container [ngTemplateOutlet]="attendanceActions" />
          </section>
          <section class="active-members-section">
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
    <ng-template #attendanceActions>
      @if (supportsNfc()) {
        <div class="portal-actions">
          <button type="button" class="secondary" [disabled]="scanning()" (click)="scan()">Marcar con NFC</button>
          @if (scanning()) { <button type="button" class="secondary" (click)="cancelScan()">Cancelar lectura</button> }
        </div>
      } @else { <p>Para marcar entrada o salida con NFC, abre XAEApp en tu teléfono.</p> }
    </ng-template>
    @if (mode() === 'home' || mode() === 'launches') {
      <div class="portal-stack">
        @if (mode() === 'home') { <h2>Lanzamientos de hoy</h2><a routerLink="/lanzamientos">Ver lanzamientos mundiales</a> }
        @if (launchError()) { <p role="alert" class="portal-error">{{ launchError() }}</p> }
        <div class="portal-grid">
          @for (launch of visibleLaunches(); track launch.id || launch.code) {
            <article class="portal-card">
              @if (launch.rocket_image) { <img [src]="httpsImage(launch.rocket_image)" referrerpolicy="no-referrer" alt="" width="420" loading="lazy"> }
              <h3>{{ launch.rocket || launch.name || launch.code }}</h3>
              @if (launch.provider_logo) { <img [src]="httpsImage(launch.provider_logo)" referrerpolicy="no-referrer" alt="" width="72" loading="lazy"> }
              <p>{{ launch.provider }} · {{ launch.code }}</p><p>{{ launch.purpose }}</p>
              @if (includesDay(launch)) {
                <p>{{ launch.net | date:(launch.precision === 'MIN' ? 'medium' : 'longDate') }}{{launch.precision === 'MIN' ? ' · Hora local' : ''}}</p>
              } @else { <p>Fecha exacta por confirmar</p> }
              <p>{{ launch.status }} {{ launch.location }}</p>
            </article>
          } @empty { @if (!loading() && !launchError()) { <p>No hay lanzamientos en esta selección.</p> } }
        </div>
      </div>
    }
    @if (mode() === 'calendar') {
      <div class="portal-card portal-form">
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
  readonly scanning = signal(false);
  private nfc?: AbortController;
  private markAttempt?: { token: string; request: string };
  private event?: Appointment;
  private request = newRequest();
  month = this.localDay(new Date()).slice(0, 7);
  scope: number | null = null;
  title = '';
  location = '';
  start = '';
  end = '';
  allDay = false;

  constructor() { super(); inject(DestroyRef).onDestroy(() => this.nfc?.abort()); }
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
  httpsImage(value: string) { return value.startsWith('https://') ? value : ''; }
  private async readPresence() {
    const [presence, attendance] = await Promise.all([
      this.api.list<Presence>('xae_lab_members_today', {}, 'id'),
      this.api.rpc<{ inside: boolean }>('xae_my_lab_attendance'),
    ]);
    this.presence.set(presence); this.attendance.set(attendance);
  }
  supportsNfc() { return 'NDEFReader' in window; }
  cancelScan() { this.nfc?.abort(); this.scanning.set(false); }
  async scan() {
    if (this.scanning()) return;
    const NDEFReader = (window as unknown as { NDEFReader?: new () => NfcReader }).NDEFReader;
    if (!NDEFReader) return;
    const controller = this.nfc = new AbortController();
    const reader = new NDEFReader();
    this.scanning.set(true);
    this.notice.set('Acerca el teléfono a la etiqueta del laboratorio.');
    reader.addEventListener('reading', event => {
      const records = (event as Event & { message: { records: NfcRecord[] } }).message.records;
      this.cancelScan();
      void this.run(async () => {
        const value = records.filter(record => record.recordType === 'xaeapp:attendance' && record.data?.byteLength === 64)
          .map(record => new TextDecoder('utf-8').decode(record.data))
          .find(text => /^[a-f0-9]{64}$/.test(text));
        if (!value) throw new Error('Esta etiqueta no corresponde al laboratorio.');
        const request = this.markAttempt?.token === value ? this.markAttempt.request : newRequest();
        this.markAttempt = { token: value, request };
        await this.api.rpc('xae_mark_lab_attendance', { p_token: value, p_request: request });
        this.markAttempt = undefined;
        await this.readPresence();
        this.notice.set('Marcación registrada.');
      });
    }, { once: true, signal: controller.signal });
    try { await reader.scan({ signal: controller.signal }); }
    catch { this.cancelScan(); this.error.set('No se pudo iniciar la lectura NFC. Revisa los permisos del navegador.'); }
  }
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
