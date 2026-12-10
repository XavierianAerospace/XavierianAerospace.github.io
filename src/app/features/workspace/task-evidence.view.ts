import { Component, input, OnInit, output, signal } from '@angular/core';
import { RecordQr } from './record-qr';
import { FormsModule } from '@angular/forms';
import { newRequest } from '../../core/services/portal-api';
import { MemberView, Page, Task, TaskReport } from './workspace-data';

export const reportSections = [
  { key: 'objective', label: 'Objetivo y criterio de éxito', required: true },
  { key: 'method', label: 'Montaje y procedimiento', required: true },
  { key: 'data', label: 'Datos y observaciones', required: false },
  { key: 'decisions', label: 'Decisiones de diseño', required: false },
  { key: 'results', label: 'Resultados', required: true },
  { key: 'verification', label: 'Verificación y límites', required: false },
  { key: 'next', label: 'Acciones siguientes', required: false },
];
interface Entry {
  id: number; title: string; notes: string; entry_kind: string; attachment_name?: string; attachment_path?: string;
}
interface ReportEditor extends TaskReport { can_edit?: boolean }
interface Issue { status: string; issue_url?: string }

@Component({
  selector: 'xae-task-evidence', standalone: true, imports: [FormsModule, RecordQr],
  template: `
    @if (error()) { <p class="portal-error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    @if (task().task_kind === 'laboratory') {
      <h3>Bitácora</h3>
      <ul class="portal-list">
        @for (entry of entries(); track entry.id) {
          <li><strong>{{ entry.title }}</strong><p>{{ entry.notes }}</p>
            @if (entry.attachment_path) {
              <button type="button" class="secondary" (click)="attachment(entry)">{{ entry.attachment_name || 'Abrir evidencia' }}</button>
            }
            @if (editable()) {
              <label><input type="checkbox" [checked]="labIds.has(entry.id)" (change)="toggleEntry(entry.id)">Incluir en informe</label>
            }
          </li>
        } @empty { <li>La bitácora está vacía.</li> }
      </ul>
      @if (more()) { <button class="secondary" type="button" [disabled]="loading()" (click)="moreEntries()">Ver entradas anteriores</button> }
      @if (canAppend()) {
        <details><summary>Registrar trabajo</summary>
          <form class="portal-form" #entryForm="ngForm" (ngSubmit)="saveEntry()">
            <label>Tipo<select name="kind" [(ngModel)]="entryKind">
              <option value="work">Trabajo</option><option value="observation">Observación</option><option value="result">Resultado</option>
            </select></label>
            <label>Título<input name="title" required maxlength="150" [(ngModel)]="entryTitle"></label>
            <label>Notas<textarea name="notes" required maxlength="5000" [(ngModel)]="entryNotes"></textarea></label>
            <label>Evidencia<input type="file" (change)="file($event)" accept=".pdf,.jpg,.jpeg,.png,.csv,.txt"></label>
            <button type="submit" [disabled]="loading() || entryForm.invalid">Guardar entrada</button>
          </form>
        </details>
      }
    }
    <div class="portal-actions">
      @if (report()?.published_at) { <xae-record-qr kind="report" [recordId]="report()!.id" [title]="report()!.title" /><button type="button" class="secondary" [disabled]="loading()" (click)="pdf()">Ver PDF</button> }
      @if (issue()?.status; as issueState) { <span>GitHub · {{ issueState }}</span> }
      @if (task().task_kind === 'laboratory' && task().can_complete && task().estado === 'pendiente' && entries().length) {
        <button type="button" class="secondary" [disabled]="loading()" (click)="completeFromLog()">Completar con bitácora</button>
      }
      @if (editable()) { <button type="button" class="secondary" [disabled]="loading()" (click)="editor.set(!editor())">
        {{ report()?.published_at ? 'Editar informe' : 'Generar informe' }}
      </button> }
    </div>
    @if (editor()) {
      <form class="portal-form" #reportForm="ngForm" (ngSubmit)="publish()">
        @for (part of parts; track part.key) {
          <label>{{ part.label }}<textarea [name]="part.key" [required]="part.required" maxlength="3500" [(ngModel)]="sections[part.key]"></textarea></label>
        }
        @if (!report()?.published_at) {
          <div class="portal-form">
            <label>Sección para transcripción<select name="audioSection" [(ngModel)]="audioSection">
              @for (part of parts; track part.key) { <option [value]="part.key">{{ part.label }}</option> }
            </select></label>
            <label>Archivo de audio<input type="file" accept=".m4a,.mp3,.wav,.webm,.ogg" (change)="audio($event)"></label>
            <button type="button" class="secondary" [disabled]="loading() || !audioFile" (click)="transcribe()">Transcribir audio</button>
          </div>
          @if (task().can_complete) {
            <label class="check"><input type="checkbox" name="closeTask" [(ngModel)]="closeTask">Completar la tarea al publicar</label>
          }
        }
        <button type="submit" [disabled]="loading() || reportForm.invalid">Publicar PDF</button>
      </form>
    }
  `,
})
export class TaskEvidenceView extends MemberView implements OnInit {
  readonly task = input.required<Task>();
  readonly changed = output<void>();
  readonly parts = reportSections;
  readonly entries = signal<Entry[]>([]);
  readonly canAppend = signal(false);
  readonly more = signal(false);
  readonly report = signal<ReportEditor | null>(null);
  readonly issue = signal<Issue | null>(null);
  readonly editor = signal(false);
  readonly labIds = new Set<number>();
  readonly audioIds: string[] = [];
  sections: Record<string, string> = {};
  entryKind = 'work';
  entryTitle = '';
  entryNotes = '';
  entryFile?: File;
  audioFile?: File;
  audioSection = 'objective';
  closeTask = false;
  private entryRequest = newRequest();
  private reportRequest = newRequest();
  private audioRequest = newRequest();

  ngOnInit() {
    void this.run(async () => {
      const [report, issue] = await Promise.all([
        this.api.rpc<ReportEditor | null>('xae_get_task_report', { p_task: this.task().id }),
        this.api.rpc<Issue | null>('xae_github_issue_status', { p_task: this.task().id }),
        this.task().task_kind === 'laboratory' ? this.readEntries(false) : Promise.resolve(),
      ]);
      const review = report?.published_at
        ? await this.api.rpc<ReportEditor | null>('xae_review_task_report', { p_report: report.id }) : report;
      this.report.set(review ?? report);
      this.issue.set(issue);
      this.sections = { ...(review ?? report)?.sections };
    });
  }

  editable() { return this.report()?.published_at ? this.report()?.can_edit === true : this.task().can_complete || this.task().can_manage; }
  toggleEntry(id: number) { if (!this.labIds.delete(id)) this.labIds.add(id); }
  file(event: Event) { this.entryFile = (event.target as HTMLInputElement).files?.[0]; }
  audio(event: Event) { this.audioFile = (event.target as HTMLInputElement).files?.[0]; this.audioRequest = newRequest(); }
  moreEntries() { void this.run(() => this.readEntries(true)); }

  private async readEntries(append: boolean) {
    const data = await this.api.rpc<Page<Entry> & { can_append: boolean }>('xae_lab_entries', {
      p_task: this.task().id, p_before: append ? this.entries().at(-1)?.id : null,
    });
    this.entries.set(append ? [...this.entries(), ...data.items] : data.items);
    this.more.set(data.more);
    this.canAppend.set(data.can_append);
  }

  attachment(entry: Entry) { if (entry.attachment_path) void this.run(() => this.openFile('lab-evidence', entry.attachment_path!)); }

  saveEntry() {
    void this.run(async () => {
      const file = this.entryFile;
      const extension = file?.name.split('.').pop()?.toLowerCase();
      const path = file ? `${this.api.profile()!.auth_id}/${this.task().id}/${this.entryRequest}.${extension}` : undefined;
      if (file && (!extension || !['pdf', 'jpg', 'jpeg', 'png', 'csv', 'txt'].includes(extension) || file.size > 10 * 1024 * 1024)) {
        throw new Error('Selecciona evidencia admitida de hasta 10 MB.');
      }
      if (file && path) await this.api.upload('lab-evidence', path, file);
      try {
        await this.api.rpc('xae_add_lab_entry', { p_task: this.task().id, p_request: this.entryRequest,
          p_entry: { title: this.entryTitle.trim(), notes: this.entryNotes.trim(), entry_kind: this.entryKind,
            ...(path ? { attachment_path: path, attachment_name: file!.name } : {}) } });
      } catch (error) {
        if (path && error && typeof error === 'object' && 'code' in error) await this.api.remove('lab-evidence', [path]);
        throw error;
      }
      this.entryRequest = newRequest();
      this.entryTitle = ''; this.entryNotes = ''; this.entryFile = undefined;
      await this.readEntries(false);
    });
  }

  transcribe() {
    void this.run(async () => {
      const file = this.audioFile;
      const extension = file?.name.split('.').pop()?.toLowerCase();
      if (!file || file.size > 4 * 1024 * 1024 || !extension || !['m4a', 'mp3', 'wav', 'webm', 'ogg'].includes(extension)) {
        throw new Error('Selecciona un audio compatible de hasta 4 MB.');
      }
      const result = await this.api.functions<{ id: string; transcript: string }>('task-reports', file, {
        'x-xae-action': 'transcribe', 'x-task-id': String(this.task().id), 'x-audio-id': this.audioRequest,
        'x-report-section': this.audioSection, 'x-audio-extension': extension,
      });
      if (!this.audioIds.includes(result.id)) {
        this.audioIds.push(result.id);
        this.sections[this.audioSection] = [this.sections[this.audioSection], result.transcript].filter(Boolean).join('\n');
      }
      this.audioFile = undefined;
      this.notice.set('Transcripción añadida. Revísala antes de publicar.');
    });
  }

  publish() {
    void this.run(async () => {
      const report = this.report();
      const published = await this.api.functions<ReportEditor>('task-reports', report?.published_at
        ? { reportId: report.id, requestId: this.reportRequest, baseRevision: report.revision, sections: this.sections }
        : { taskId: this.task().id, requestId: this.reportRequest, sections: this.sections,
          labIds: [...this.labIds], audioIds: this.audioIds, closeTask: this.closeTask });
      this.report.set({ ...published, can_edit: report?.can_edit ?? true });
      this.reportRequest = newRequest();
      this.editor.set(false);
      this.notice.set('Informe publicado.');
      this.changed.emit();
    });
  }
  completeFromLog() {
    void this.run(async () => {
      await this.api.rpc('xae_complete_task', { p_task_id: this.task().id });
      this.notice.set('Tarea completada.');
      this.changed.emit();
    });
  }
  pdf() { const report = this.report(); if (report) void this.run(() => this.downloadReport(report)); }
}
