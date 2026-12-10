import { Reveal } from '../../core/services/reveal';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { newRequest } from '../../core/services/portal-api';
import { MemberView, Task } from './workspace-data';
import { TaskEvidenceView } from './task-evidence.view';

interface Delivery { task: Task; status: string }
interface Choice { id: number; name: string; project_id?: number }
interface Person extends Choice { total: number; completed: number; overdue: number; on_time: number }
interface Board {
  deliveries: Delivery[]; more: boolean; projects?: Choice[]; modules?: Choice[]; people?: Person[];
  metrics?: { total: number; completed: number; overdue: number; on_time: number; to_review: number; approved: number };
}
interface Review { id: number; reviewer: string; decision: string; notes: string }
interface DeliveryDetail { task: Task; can_review: boolean; reviews: Review[] }
interface Governance {
  current_office: string; can_assign_vice: boolean; can_initialize_presidency: boolean;
  offices: { code: string; label: string; holders: string[] }[];
  levels: { code: string; label: string; minimum_completed_semesters: number }[];
  members: (Choice & { office?: string; level: string; semesters: number; evidence: string })[];
}

@Component({
  selector: 'xae-leadership', standalone: true, imports: [Reveal, FormsModule, TaskEvidenceView],
  styleUrl: '../admin/admin.component.scss',
  template: `
    <div class="admin-page">
      <header class="admin-header">
        <h1 class="page-title">{{ canLead() ? 'Liderazgo' : 'Mis entregas' }}</h1>
        <p class="page-subtitle">Seguimiento de tareas, informes y revisiones</p>
      </header>
    @if (error()) { <p class="portal-error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    <div xaeReveal class="portal-card portal-form">
      <div class="portal-actions">
        <button type="button" class="secondary" [disabled]="loading()" (click)="select('mine')">Mis entregas</button>
        @if (canLead()) { <button type="button" class="secondary" [disabled]="loading()" (click)="select('board')">Tablero de liderazgo</button> }
        @if (executive()) { <button type="button" class="secondary" [disabled]="loading()" (click)="select('roles')">Cargos del semillero</button> }
      </div>
      @if (mode() === 'board') {
        <div class="portal-grid">
          <label>Proyecto<select [(ngModel)]="project" (ngModelChange)="changeProject()"><option [ngValue]="null">Todos</option>
            @for (item of board()?.projects ?? []; track item.id) { <option [ngValue]="item.id">{{ item.name }}</option> }
          </select></label>
          <label>Módulo<select [(ngModel)]="module" (ngModelChange)="refresh()"><option [ngValue]="null">Todos</option>
            @for (item of modules(); track item.id) { <option [ngValue]="item.id">{{ item.name }}</option> }
          </select></label>
          <label>Persona<select [(ngModel)]="person" (ngModelChange)="refresh()"><option [ngValue]="null">Todas</option>
            @for (item of board()?.people ?? []; track item.id) { <option [ngValue]="item.id">{{ item.name }}</option> }
          </select></label>
          <label>Estado<select [(ngModel)]="status" (ngModelChange)="refresh()">
            <option value="all">Todos</option><option value="overdue">Vencidas</option><option value="to_review">Por revisar</option>
            <option value="approved">Aprobadas</option><option value="changes_requested">Ajustes solicitados</option>
          </select></label>
        </div>
      }
    </div>
    @if (loading()) { <p role="status">Consultando entregas…</p> }
    @if (mode() !== 'roles') {
      @if (mode() === 'board') {
        @if (board()?.metrics; as metrics) {
          <div class="stats-section portal-stack">
            @for (stat of [{ value: metrics.total, label: 'Entregas' }, { value: metrics.completed, label: 'Completadas' },
              { value: metrics.on_time, label: 'A tiempo' }, { value: metrics.overdue, label: 'Vencidas' },
              { value: metrics.to_review, label: 'Por revisar' }]; track stat.label) {
              <div class="stat-card"><div class="stat-info"><strong class="stat-value">{{ stat.value }}</strong><span class="stat-label">{{ stat.label }}</span></div></div>
            }
          </div>
        }
        <details class="portal-card portal-stack"><summary>Rendimiento por persona</summary>
          <ul class="portal-list">
            @for (item of board()?.people ?? []; track item.id) {
              <li>{{ item.name }} · {{ item.completed }} de {{ item.total }} completadas · {{ item.on_time }} a tiempo</li>
            }
          </ul>
        </details>
      }
      <div class="portal-grid portal-stack">
        @for (delivery of rows(); track delivery.task.id) {
          <article class="portal-card">
            <h2>{{ delivery.task.titulo }}</h2><p>{{ labels[delivery.status] || delivery.status }} · {{ delivery.task.project_path }}</p>
            <button type="button" class="secondary" [disabled]="loading()" (click)="open(delivery.task.id)">Revisar entrega</button>
          </article>
        } @empty { @if (!loading() && !error()) { <p>No hay entregas en esta selección.</p> } }
      </div>
      @if (more()) { <button type="button" class="secondary" (click)="next()">Ver más</button> }
      @if (detail(); as delivery) {
        <article class="portal-card portal-editor">
          <h2>{{ delivery.task.titulo }}</h2><p>{{ delivery.task.descripcion }}</p>
          <xae-task-evidence [task]="delivery.task" />
          @for (review of delivery.reviews; track review.id) {
            <p>{{ review.reviewer }} · {{ labels[review.decision] || review.decision }} · {{ review.notes }}</p>
          }
          @if (delivery.can_review) {
            <form class="portal-form" (ngSubmit)="review(delivery)">
              <label>Decisión<select name="decision" [(ngModel)]="decision">
                <option value="approved">Aprobar</option><option value="changes_requested">Solicitar ajustes</option>
              </select></label>
              <label>Observaciones<textarea name="notes" [required]="decision === 'changes_requested'" maxlength="2000" [(ngModel)]="notes"></textarea></label>
              <button type="submit" [disabled]="loading()">Guardar revisión</button>
            </form>
          }
        </article>
      }
    } @else if (governance(); as structure) {
      <div class="portal-grid portal-stack">
        @for (office of structure.offices; track office.code) {
          <article class="portal-card"><h2>{{ office.label }}</h2><p>{{ office.holders.join(', ') || 'Vacante' }}</p></article>
        }
      </div>
      <form class="portal-card portal-form portal-editor" (ngSubmit)="saveRole()">
        <h3>Asignar cargo o nivel</h3>
        <label>Persona<select name="member" [(ngModel)]="member" (ngModelChange)="chooseMember()">
          <option [ngValue]="null">Seleccionar</option>
          @for (item of structure.members; track item.id) { <option [ngValue]="item.id">{{ item.name }}</option> }
        </select></label>
        <label>Cargo<select name="office" [(ngModel)]="office">
          <option value="">Sin cargo directivo</option>
          @for (item of structure.offices; track item.code) {
            @if (item.code === office || (item.code === 'vice_presidency' && structure.can_assign_vice) ||
                (item.code === 'presidency' && structure.can_initialize_presidency)) {
              <option [value]="item.code">{{ item.label }}</option>
            }
          }
        </select></label>
        <label>Nivel<select name="level" [(ngModel)]="level">
          @for (item of structure.levels; track item.code) { <option [value]="item.code">{{ item.label }}</option> }
        </select></label>
        @if (level !== 'general') {
          <label>Semestres completados<input name="semesters" type="number" min="0" max="100" [(ngModel)]="semesters"></label>
          <label>Evidencia<textarea name="evidence" maxlength="2000" [(ngModel)]="evidence"></textarea></label>
        }
        <button type="submit" [disabled]="loading() || !member">Guardar cargo</button>
        @if (structure.current_office === 'presidency' && member && member !== ownId()) {
          <label class="check"><input type="checkbox" name="transfer" [(ngModel)]="confirmTransfer">
            Confirmo la transferencia definitiva de la Presidencia a la persona seleccionada
          </label>
          <button class="secondary" type="button" [disabled]="loading() || !confirmTransfer" (click)="transfer()">Transferir Presidencia</button>
        }
      </form>
    }
    </div>
  `,
})
export class LeadershipView extends MemberView implements OnInit {
  readonly mode = signal('mine');
  readonly rows = signal<Delivery[]>([]);
  readonly more = signal(false);
  readonly board = signal<Board | null>(null);
  readonly detail = signal<DeliveryDetail | null>(null);
  readonly governance = signal<Governance | null>(null);
  readonly labels: Record<string, string> = { pending: 'Pendiente', to_review: 'Por revisar', approved: 'Aprobada', changes_requested: 'Ajustes solicitados' };
  project: number | null = null;
  module: number | null = null;
  person: number | null = null;
  status = 'all';
  decision = 'approved';
  notes = '';
  member: number | null = null;
  office = '';
  level = 'general';
  semesters = 0;
  evidence = '';
  confirmTransfer = false;
  private request = newRequest();
  ngOnInit() { this.select(this.canLead() ? 'board' : 'mine'); }
  executive() { return !!(this.api.profile()?.executive_overview || this.api.profile()?.role === 'superuser'); }
  canLead() { return this.executive() || !!this.api.profile()?.liderSubsistema; }
  ownId() { return this.api.profile()?.id; }
  modules() { return (this.board()?.modules ?? []).filter(item => !this.project || item.project_id === this.project); }
  changeProject() { this.module = null; this.person = null; this.refresh(); }
  select(mode: string) {
    this.mode.set(mode); this.detail.set(null); this.rows.set([]);
    void this.run(async () => {
      if (mode === 'roles') this.governance.set(await this.api.rpc<Governance>('xae_semillero_structure'));
      else await this.load(false);
    });
  }
  refresh() { void this.run(() => this.load(false)); }
  next() { void this.run(() => this.load(true)); }
  private async load(append: boolean) {
    const p_before = append ? this.rows().at(-1)?.task.id : null;
    const mode = this.mode();
    const result = await this.api.rpc<Board>(mode === 'mine' ? 'xae_my_delivery_page' : 'xae_leadership_board',
      mode === 'mine' ? { p_before } : { p_before, p_project: this.project, p_module: this.module, p_person: this.person, p_status: this.status });
    if (!append && mode === 'board') this.board.set(result);
    this.rows.set(append ? [...this.rows(), ...result.deliveries] : result.deliveries);
    this.more.set(result.more);
  }
  open(task: number) {
    void this.run(async () => {
      this.detail.set(await this.api.rpc<DeliveryDetail>('xae_delivery_detail', { p_task: task }));
      this.notes = ''; this.request = newRequest();
    });
  }
  review(delivery: DeliveryDetail) {
    void this.run(async () => {
      await this.api.rpc('xae_review_delivery', { p_task: delivery.task.id, p_decision: this.decision,
        p_notes: this.notes.trim(), p_previous: delivery.reviews[0]?.id ?? null, p_request: this.request });
      this.request = newRequest(); this.detail.set(null);
      await this.load(false);
      this.notice.set('Revisión guardada.');
    });
  }
  chooseMember() {
    const target = this.governance()?.members.find(item => item.id === this.member);
    this.office = target?.office ?? ''; this.level = target?.level ?? 'general';
    this.semesters = target?.semesters ?? 0; this.evidence = target?.evidence ?? ''; this.confirmTransfer = false;
  }
  saveRole() {
    void this.run(async () => {
      await this.api.rpc('xae_set_semillero_member', { p_member: this.member, p_office: this.office || null,
        p_level: this.level, p_semesters: this.semesters, p_evidence: this.evidence.trim() });
      this.governance.set(await this.api.rpc<Governance>('xae_semillero_structure'));
      await this.api.refreshProfile(); this.notice.set('Cargo actualizado.');
    });
  }
  transfer() {
    if (!this.confirmTransfer) return;
    void this.run(async () => {
      await this.api.rpc('xae_transfer_presidency', { p_member: this.member });
      this.governance.set(await this.api.rpc<Governance>('xae_semillero_structure'));
      this.confirmTransfer = false;
      await this.api.refreshProfile(); this.notice.set('Presidencia transferida.');
    });
  }
}
