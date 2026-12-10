import { Reveal } from '../../core/services/reveal';
import { Component, input, OnInit, signal } from '@angular/core';
import { RecordQr } from './record-qr';
import { FormsModule } from '@angular/forms';
import { newRequest } from '../../core/services/portal-api';
import { MemberView, Page, Scope, TaskReport } from './workspace-data';
import { reportSections } from './task-evidence.view';

export interface Template { id: number; key: string; title: string; description: string; icon: string; activo: boolean; orden: number }
interface Field { id: number; key: string; label: string; type: string; options?: string[]; requerido: boolean; revision?: string; requiredFiles?: number }
interface Period { section_key: string; display_name?: string; instructions?: string; required_files: number; frecuencia: string }
interface Submission { id: number; form_type: string; storage_path?: string; file_name?: string; submitted_at?: string; answers?: Record<string, unknown> }

@Component({
  selector: 'xae-documents', standalone: true, imports: [Reveal, FormsModule, RecordQr],
  template: `
    @if (error()) { <p class="portal-error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    @if (!scannedForm() && !scannedReport()) {
    <div xaeReveal class="portal-card portal-form">
      <div class="portal-actions">
        <button type="button" class="secondary" [disabled]="loading()" (click)="show('reports')">Informes</button>
        <button type="button" class="secondary" [disabled]="loading()" (click)="show('forms')">Formularios</button>
        <button type="button" class="secondary" [disabled]="loading()" (click)="show('history')">Mis envíos</button>
        @if (canAuthor()) { <button type="button" class="secondary" [disabled]="loading()" (click)="newForm()">Crear formulario</button> }
      </div>
      @if (mode() === 'reports') {
        <label>Proyecto, módulo o equipo<select [(ngModel)]="scope" (ngModelChange)="loadReports()">
          <option [ngValue]="null">Todos</option>
          @for (item of scopeRows(); track item.id) { <option [ngValue]="item.id">{{ item.name }}</option> }
        </select></label>
      }
    </div>
    }
    @if (loading()) { <p role="status">Consultando documentos…</p> }
    @if (mode() === 'reports') {
      <div class="portal-grid portal-stack">
        @for (report of reports(); track report.id) {
          <article class="portal-card"><h2>{{ report.title }}</h2><p>{{ report.code }} · {{ report.project_path }}</p>
            <div class="portal-actions">
              <xae-record-qr kind="report" [recordId]="report.id" [title]="report.title" />
              <button type="button" class="secondary" [disabled]="loading()" (click)="pdf(report)">Ver PDF</button>
              <button type="button" class="secondary" [disabled]="loading()" (click)="openReport(report)">Revisar informe</button>
            </div>
          </article>
        } @empty { @if (!loading() && !error()) { <p>No hay informes publicados.</p> } }
      </div>
      @if (more()) { <button type="button" class="secondary" [disabled]="loading()" (click)="loadReports(true)">Ver más</button> }
      @if (reportDetail(); as report) {
        <form class="portal-card portal-form portal-editor" #form="ngForm" (ngSubmit)="revise(report)">
          <h3>{{ report.title }}</h3><p>Revisión {{ report.revision }} @if (report.github_status) { · GitHub {{ report.github_status }} }</p>
          @for (part of parts; track part.key) {
            <label>{{ part.label }}<textarea [name]="part.key" [(ngModel)]="sections[part.key]" [readonly]="!report.can_edit"
              [required]="part.required" maxlength="3500"></textarea></label>
          }
          @if (report.can_edit) { <button type="submit" [disabled]="form.invalid || loading()">Guardar revisión</button> }
        </form>
      }
    }
    @if (mode() === 'forms') {
      <div class="portal-grid portal-stack">
        @for (form of templates(); track form.id) {
          <article class="portal-card">
            <h2>{{ form.title }}</h2><p>{{ form.description }}</p>
            <xae-record-qr kind="form" [recordId]="form.id" [title]="form.title" />
            @if (form.activo) { <button type="button" class="secondary" [disabled]="loading()" (click)="open(form)">Llenar formulario</button> }
            @if (canAuthor()) { <button type="button" class="secondary" [disabled]="loading()" (click)="manage(form)">Gestionar plantilla</button> }
          </article>
        } @empty { @if (!loading() && !error()) { <p>No hay formularios disponibles.</p> } }
      </div>
      @if (selected(); as template) {
        <form class="portal-form portal-card portal-editor" #form="ngForm" (ngSubmit)="submit(template)">
          <h3>{{ template.title }}</h3>
          @for (field of fields(); track field.id) {
            <label>{{ field.label }}
              @switch (field.type) {
                @case ('archivo') { <input type="file" (change)="file($event, field.key)"
                  [multiple]="(field.requiredFiles ?? 1) > 1" accept=".pdf,.png,.jpg,.jpeg,.csv,.txt,.docx,.xlsx"> }
                @case ('radio') {
                  <select [name]="field.key" [required]="field.requerido" [(ngModel)]="answers[field.key]">
                    <option value="">Seleccionar</option>
                    @for (option of field.options ?? []; track option) { <option [value]="option">{{ option }}</option> }
                  </select>
                }
                @case ('multiline') { <textarea [name]="field.key" [required]="field.requerido" maxlength="5000" [(ngModel)]="answers[field.key]"></textarea> }
                @default { <input [name]="field.key" [required]="field.requerido" maxlength="5000" [(ngModel)]="answers[field.key]"> }
              }
            </label>
          } @empty { <p>La plantilla aún no tiene campos.</p> }
          <button type="submit" [disabled]="loading() || form.invalid || !fields().length">Enviar</button>
        </form>
      }
    }
    @if (mode() === 'history') {
      <ul xaeReveal class="portal-list portal-card portal-stack">
        @for (item of history(); track item.form_type + ':' + item.id + ':' + !!item.storage_path) {
          <li><strong>{{ item.file_name || templateName(item.form_type) }}</strong><p>{{ item.submitted_at }}</p>
            <xae-record-qr [kind]="item.storage_path ? 'document' : 'submission'" [recordId]="item.id" [title]="item.file_name || templateName(item.form_type)" />
            @if (item.storage_path) { <button type="button" class="secondary" (click)="submittedFile(item)">Abrir documento</button> }
          </li>
        } @empty { @if (!loading() && !error()) { <li>No hay envíos.</li> } }
      </ul>
    }
    @if (editing()) {
      <form class="portal-card portal-form portal-editor" #form="ngForm" (ngSubmit)="saveForm()">
        <h3>{{ draft?.title || 'Crear formulario' }}</h3>
        <label>Título<input name="title" required maxlength="150" [(ngModel)]="title"></label>
        <label>Descripción<textarea name="description" maxlength="4000" [(ngModel)]="description"></textarea></label>
        <label>Frecuencia<select name="frequency" [(ngModel)]="frequency">
          <option value="ninguna">Sin reinicio</option><option value="semanal">Semanal</option>
          <option value="mensual">Mensual</option><option value="semestral">Semestral</option>
        </select></label>
        @if (draft) { <label class="check"><input name="active" type="checkbox" [(ngModel)]="active">Formulario activo</label> }
        <button type="submit" [disabled]="form.invalid || loading()">Guardar plantilla</button>
      </form>
      @if (draft; as template) {
        <form class="portal-card portal-form portal-editor" #form="ngForm" (ngSubmit)="saveField()">
          <h3>{{ fieldId ? 'Editar campo' : 'Agregar campo' }}</h3>
          <label>Etiqueta<input name="label" required maxlength="120" [(ngModel)]="fieldLabel"></label>
          <label>Tipo<select name="type" [(ngModel)]="fieldType">
            <option value="text">Texto</option><option value="multiline">Texto largo</option>
            <option value="radio">Selección</option><option value="archivo">Archivo</option>
          </select></label>
          @if (fieldType === 'radio') { <label>Opciones, una por línea<textarea name="options" required [(ngModel)]="fieldOptions"></textarea></label> }
          <label class="check"><input name="required" type="checkbox" [(ngModel)]="fieldRequired">Campo obligatorio</label>
          <button type="submit" [disabled]="form.invalid || loading()">{{ fieldId ? 'Guardar campo' : 'Agregar campo' }}</button>
          @if (fieldId) { <button type="button" class="secondary" (click)="editField()">Cancelar edición</button> }
          @for (item of draftFields(); track item.id; let index = $index) {
            <div class="portal-actions">
              <span>{{ item.label }} · {{ item.type }}</span>
              <button type="button" class="secondary" [disabled]="loading()" (click)="editField(item)">Editar</button>
              <button type="button" class="secondary" [disabled]="loading() || index === 0" (click)="moveField(index, -1)">Subir</button>
              <button type="button" class="secondary" [disabled]="loading() || index === draftFields().length - 1" (click)="moveField(index, 1)">Bajar</button>
            </div>
          }
        </form>
        @if (template.activo) {
          <details class="portal-card portal-editor">
            <summary>Archivar formulario</summary>
            <p>Se conservarán sus envíos y la plantilla dejará de aceptar respuestas.</p>
            <button type="button" class="secondary" [disabled]="loading()" (click)="archive(template)">Confirmar archivo</button>
          </details>
        }
      }
    }
  `,
})
export class DocumentsView extends MemberView implements OnInit {
  readonly initialScope = input<number | null>(null);
  readonly scannedForm = input<Template>();
  readonly scannedReport = input<TaskReport>();
  readonly mode = signal('reports');
  readonly scopeRows = signal<Scope[]>([]);
  readonly reports = signal<TaskReport[]>([]);
  readonly more = signal(false);
  readonly reportDetail = signal<TaskReport | null>(null);
  readonly templates = signal<Template[]>([]);
  readonly fields = signal<Field[]>([]);
  readonly draftFields = signal<Field[]>([]);
  readonly selected = signal<Template | null>(null);
  readonly history = signal<Submission[]>([]);
  readonly editing = signal(false);
  readonly parts = reportSections;
  scope: number | null = null;
  sections: Record<string, string> = {};
  answers: Record<string, string> = {};
  private files = new Map<string, File[]>();
  private request = newRequest();
  draft: Template | null = null;
  title = '';
  description = '';
  frequency = 'ninguna';
  active = false;
  fieldLabel = '';
  fieldId: number | null = null;
  fieldType = 'text';
  fieldOptions = '';
  fieldRequired = true;

  ngOnInit() {
    const form = this.scannedForm();
    const report = this.scannedReport();
    if (form) {
      this.mode.set('forms');
      this.templates.set([form]);
      if (form.activo) this.open(form);
      return;
    }
    if (report) {
      this.reports.set([report]);
      this.reportDetail.set(report);
      this.sections = { ...report.sections };
      return;
    }
    this.scope = this.initialScope();
    void this.run(async () => {
      const [scopes] = await Promise.all([this.scopes(), this.readReports(false)]);
      this.scopeRows.set(scopes);
    });
  }
  canAuthor() { const profile = this.api.profile(); return profile?.executive_overview || profile?.role === 'superuser' || profile?.document_form_scope; }
  loadReports(append = false) { void this.run(() => this.readReports(append)); }
  private async readReports(append: boolean) {
    const result = await this.api.rpc<Page<TaskReport>>('xae_list_project_reports', {
      p_scope: this.scope, p_before: append ? this.reports().at(-1)?.number : null,
    });
    this.reports.set(append ? [...this.reports(), ...result.items] : result.items);
    this.more.set(result.more);
  }
  show(mode: string) {
    this.mode.set(mode); this.editing.set(false);
    void this.run(async () => {
      if (mode === 'reports') return this.readReports(false);
      if (mode === 'forms') { this.templates.set(await this.api.forms<Template>()); return; }
      const args = { p_form_type: null, p_since: null, p_only_mine: true };
      const [docs, text, templates] = await Promise.all([
        this.api.list<Submission>('xae_document_history', args, 'id'),
        this.api.list<Submission>('xae_form_text_history', args, 'id'),
        this.api.forms<Template>(),
      ]);
      this.history.set([...docs, ...text]); this.templates.set(templates);
    });
  }
  templateName(key: string) { return this.templates().find(form => form.key === key)?.title ?? key; }
  pdf(report: TaskReport) { void this.run(() => this.downloadReport(report)); }
  openReport(report: TaskReport) {
    void this.run(async () => {
      const detail = await this.api.rpc<TaskReport | null>('xae_review_task_report', { p_report: report.id });
      if (!detail) throw new Error('El informe no está disponible.');
      this.reportDetail.set(detail); this.sections = { ...detail.sections }; this.request = newRequest();
    });
  }
  revise(report: TaskReport) {
    void this.run(async () => {
      await this.api.functions('task-reports', { reportId: report.id, requestId: this.request,
        baseRevision: report.revision, sections: this.sections });
      this.notice.set('Revisión guardada.');
      this.reportDetail.set(null);
      if (this.scannedReport()) {
        const updated = await this.api.rpc<TaskReport>('xae_review_task_report', { p_report: report.id });
        this.reports.set(updated ? [updated] : []);
      } else await this.readReports(false);
    });
  }
  submittedFile(item: Submission) { if (item.storage_path) void this.run(() => this.openFile('form-files', item.storage_path!)); }

  open(form: Template) {
    void this.run(async () => {
      this.selected.set(null); this.editing.set(false);
      if (form.key === 'document_management') {
        const sections = await this.api.formPeriods<Period>(form.key);
        this.fields.set(sections.filter(section => section.section_key).map((section, index) => ({
          id: index, key: section.section_key, label: section.display_name ?? section.section_key, type: 'archivo',
          requerido: false, requiredFiles: section.required_files,
        })));
      } else {
        this.fields.set(await this.api.rpc<Field[]>('xae_form_fields_with_revision', { p_form_id: form.id }));
      }
      this.answers = {}; this.files.clear(); this.selected.set(form);
    });
  }
  file(event: Event, key: string) {
    const files = Array.from((event.target as HTMLInputElement).files ?? []);
    if (files.length) this.files.set(key, files); else this.files.delete(key);
  }
  submit(form: Template) {
    void this.run(async () => {
      const paths: string[] = [];
      const answers: Record<string, unknown> = { ...this.answers };
      const attachments: Record<string, string>[] = [];
      try {
        for (const field of this.fields().filter(item => item.type === 'archivo')) {
          const selected = this.files.get(field.key) ?? [];
          if (!selected.length && field.requerido) throw new Error(`Adjunta el archivo de ${field.label}.`);
          if (selected.length && selected.length !== (field.requiredFiles ?? 1)) {
            throw new Error(`Selecciona ${field.requiredFiles ?? 1} archivo(s) para ${field.label}.`);
          }
          for (const file of selected) {
            const extension = file.name.split('.').pop()?.toLowerCase();
            if (!extension || !['pdf', 'png', 'jpg', 'jpeg', 'csv', 'txt', 'docx', 'xlsx'].includes(extension) ||
                file.size > 10 * 1024 * 1024 || !/^[a-z0-9_]+$/.test(form.key) || !/^[a-z0-9_]+$/.test(field.key)) {
              throw new Error('Revisa el nombre, el tipo o el tamaño del archivo.');
            }
            const path = `${this.api.profile()!.auth_id}/${form.key}/${field.key}/${newRequest()}.${extension}`;
            await this.api.upload('form-files', path, file);
            paths.push(path);
            const uploaded = { file_name: file.name, storage_path: path };
            attachments.push({ ...uploaded, section_key: field.key });
            answers[field.key] = uploaded;
          }
        }
        const revision = this.fields()[0]?.revision;
        if (form.key === 'document_management') {
          if (!attachments.length || attachments.length > 6) throw new Error('Selecciona entre 1 y 6 archivos.');
          await this.api.rpc('xae_submit_documents', { p_files: attachments });
        } else {
          await this.api.rpc(revision ? 'xae_submit_form_reviewed' : 'xae_submit_form', {
            p_form_type: form.key, p_answers: answers, ...(revision ? { p_revision: revision } : {}),
          });
        }
      } catch (error) {
        await this.api.remove('form-files', paths).catch(() => undefined);
        throw error;
      }
      this.selected.set(null);
      this.notice.set('Envío guardado.');
    });
  }
  newForm() {
    this.show('forms'); this.selected.set(null); this.draft = null; this.title = ''; this.description = '';
    this.active = false; this.frequency = 'ninguna'; this.draftFields.set([]); this.editField(); this.editing.set(true);
  }
  manage(form: Template) {
    void this.run(async () => {
      if (!await this.api.rpc<boolean>('xae_can_manage_form', { p_form_id: form.id })) throw new Error('Tu cuenta no puede gestionar esta plantilla.');
      this.selected.set(null); this.draft = form; this.title = form.title; this.description = form.description;
      this.active = form.activo;
      const [fields, periods] = await Promise.all([
        this.api.rpc<Field[]>('xae_form_fields_with_revision', { p_form_id: form.id }),
        this.api.formPeriods<Period>(form.key),
      ]);
      this.frequency = periods.find(period => !period.section_key)?.frecuencia ?? 'ninguna';
      this.draftFields.set(fields); this.editField(); this.editing.set(true);
    });
  }
  saveForm() {
    void this.run(async () => {
      const saved = await this.api.rpc<Template>('xae_save_form', { p_form_id: this.draft?.id ?? null,
        p_form: { key: this.draft?.key ?? 'form_' + newRequest().replaceAll('-', ''),
          title: this.title.trim(), description: this.description.trim(), icon: this.draft?.icon ?? '',
          activo: this.active, orden: this.draft?.orden ?? 0 }, p_frequency: this.frequency });
      this.draft = saved; this.templates.set(await this.api.forms<Template>());
      this.notice.set('Plantilla actualizada.');
    });
  }
  editField(field?: Field) {
    this.fieldId = field?.id ?? null; this.fieldLabel = field?.label ?? ''; this.fieldType = field?.type ?? 'text';
    this.fieldRequired = field?.requerido ?? true; this.fieldOptions = field?.options?.join('\n') ?? '';
  }
  saveField() {
    void this.run(async () => {
      if (!this.draft) return;
      const id = this.draft.id;
      const data = { label: this.fieldLabel.trim(), type: this.fieldType, requerido: this.fieldRequired,
        options: this.fieldType === 'radio' ? this.fieldOptions.split('\n').map(option => option.trim()).filter(Boolean) : [] };
      if (this.fieldId) await this.api.updateFormField(id, this.fieldId, data);
      else await this.api.addFormField({ ...data, form_id: id, key: 'campo_' + newRequest().replaceAll('-', ''), orden: this.draftFields().length });
      this.editField();
      this.draftFields.set(await this.api.rpc<Field[]>('xae_form_fields_with_revision', { p_form_id: id }));
    });
  }
  moveField(index: number, direction: number) {
    void this.run(async () => {
      if (!this.draft) return;
      const IDs = this.draftFields().map(field => field.id);
      const next = index + direction;
      if (next < 0 || next >= IDs.length) return;
      [IDs[index], IDs[next]] = [IDs[next], IDs[index]];
      await this.api.rpc('xae_reorder_form_fields', { p_form_id: this.draft.id, p_field_ids: IDs });
      this.draftFields.set(await this.api.rpc<Field[]>('xae_form_fields_with_revision', { p_form_id: this.draft.id }));
    });
  }
  archive(form: Template) {
    void this.run(async () => {
      await this.api.rpc('xae_archive_form', { p_form_id: form.id });
      this.editing.set(false);
      this.templates.set(await this.api.forms<Template>());
      this.notice.set('Formulario archivado.');
    });
  }
}
