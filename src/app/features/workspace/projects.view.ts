import { Component, input, OnChanges, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Member, MemberView, Page, Scope, scopeKinds, TaskReport } from './workspace-data';

@Component({
  selector: 'xae-projects', standalone: true, imports: [FormsModule, RouterLink],
  template: `
    @if (error()) { <p class="portal-error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    @if (loading()) { <p role="status">Consultando…</p> }
    @if (mode() === 'members') {
      <div class="portal-grid">
        @for (person of people(); track person.id) {
          <article class="portal-card"><h2>{{ memberName(person) }}</h2><p>{{ person.subsistemas?.join(' · ') }}</p></article>
        } @empty { @if (!loading() && !error()) { <p>No hay integrantes visibles.</p> } }
      </div>
    } @else {
      @if (current(); as parent) {
        <div class="portal-card portal-stack">
          <a [routerLink]="parent.parent_id ? ['/portal','proyectos', parent.parent_id] : ['/portal','proyectos']">Volver a proyectos</a>
          @if (logo()) { <img [src]="logo()" alt="" width="96"> }
          <h2>{{ parent.name }}</h2>
          <p>{{ kinds[parent.kind] || parent.kind }}</p>
          <a routerLink="/portal/calendario">Calendario del semillero</a>
          @if (parent.can_manage) {
            <div class="portal-form">
              <label>Cambiar logo<input type="file" accept="image/png,image/jpeg" (change)="updateLogo($event, parent.id)"></label>
            </div>
          }
        </div>
      }
      <div class="portal-grid">
        @for (scope of children(); track scope.id) {
          <a class="portal-card" [routerLink]="['/portal','proyectos', scope.id]">
            <h2>{{ scope.name }}</h2><p>{{ kinds[scope.kind] || scope.kind }}</p>
          </a>
        } @empty { @if (!loading() && !error()) { <p>No hay apartados visibles en este nivel.</p> } }
      </div>
      @if (current(); as parent) {
        @if (parent.can_manage && parent.child_kinds.length) {
          <form class="portal-card portal-form portal-editor" #form="ngForm" (ngSubmit)="create(parent.id)">
            <h3>Agregar apartado</h3>
            <label>Tipo<select name="kind" [(ngModel)]="childKind" required>
              @for (kind of parent.child_kinds; track kind) { <option [value]="kind">{{ kinds[kind] || kind }}</option> }
            </select></label>
            <label>Nombre<input name="name" required maxlength="120" [(ngModel)]="childName"></label>
            <button type="submit" [disabled]="loading() || form.invalid">Crear apartado</button>
          </form>
        }
        <div class="portal-grid portal-stack">
          <article class="portal-card">
            <h3>Integrantes del apartado</h3>
            @for (person of people(); track person.id) {
              <p>{{ memberName(person) }} · {{ person.role === 'lead' ? 'Líder' : 'Miembro' }}</p>
            } @empty { <p>No hay personas asignadas.</p> }
            @if (parent.can_manage) {
              <button type="button" class="secondary" [disabled]="loading()" (click)="loadDirectory()">Asignar rol</button>
              @if (directory().length) {
                <div class="portal-form">
                  <label>Persona<select [(ngModel)]="personId"><option [ngValue]="null">Seleccionar</option>
                    @for (person of directory(); track person.id) { <option [ngValue]="person.id">{{ memberName(person) }}</option> }
                  </select></label>
                  <label>Rol<select [(ngModel)]="role"><option value="member">Miembro</option><option value="lead">Líder</option><option value="">Retirar</option></select></label>
                  <button type="button" [disabled]="loading() || !personId" (click)="assign(parent.id)">Guardar rol</button>
                </div>
              }
            }
          </article>
          <article class="portal-card">
            <h3>Documentos del apartado</h3>
            @for (report of reportRows(); track report.id) {
              <div class="portal-actions"><span>{{ report.title }}</span>
                <button type="button" class="secondary" [disabled]="loading()" (click)="pdf(report)">Ver PDF</button>
              </div>
            } @empty { <p>No hay informes publicados en este apartado.</p> }
            <a [routerLink]="['/portal','documentos',parent.id]">Ver y editar documentos</a>
          </article>
        </div>
      }
    }
  `,
})
export class ProjectsView extends MemberView implements OnChanges {
  readonly scopeId = input<number | null>(null);
  readonly mode = input('projects');
  readonly kinds = scopeKinds;
  readonly all = signal<Scope[]>([]);
  readonly people = signal<Member[]>([]);
  readonly directory = signal<Member[]>([]);
  readonly reportRows = signal<TaskReport[]>([]);
  readonly logo = signal('');
  childKind = '';
  childName = '';
  role = 'member';
  personId: number | null = null;
  private generation = 0;

  ngOnChanges() { void this.load(); }
  current() { return this.all().find(scope => scope.id === this.scopeId()); }
  children() { return this.all().filter(scope => (scope.parent_id ?? null) === this.scopeId()); }

  private async load() {
    const generation = ++this.generation;
    const id = this.scopeId();
    this.people.set([]); this.directory.set([]); this.reportRows.set([]); this.logo.set(''); this.error.set('');
    this.loading.set(true);
    try {
      if (this.mode() === 'members') {
        const people = await this.api.list<Member>('xae_directory', {}, 'id');
        if (generation === this.generation) this.people.set(people);
        return;
      }
      const all = this.all().length ? this.all() : await this.scopes();
      if (generation !== this.generation) return;
      this.all.set(all);
      const current = all.find(scope => scope.id === id);
      if (id && !current) throw new Error('Este apartado no está disponible para tu cuenta.');
      if (!current) return;
      this.childKind = current.child_kinds[0] ?? '';
      const [people, reports, logo] = await Promise.all([
        this.api.list<Member>('xae_scope_members', { p_scope: id }, 'id'),
        this.api.rpc<Page<TaskReport>>('xae_list_project_reports', { p_scope: id }),
        this.api.signed('project-logos', `${id}/logo`).catch(() => ''),
      ]);
      if (generation !== this.generation) return;
      this.people.set(people); this.reportRows.set(reports.items); this.logo.set(logo);
    } catch (error) {
      if (generation === this.generation) this.error.set((error as Error).message);
    } finally {
      if (generation === this.generation) this.loading.set(false);
    }
  }

  loadDirectory() { void this.run(async () => this.directory.set(await this.api.list<Member>('xae_directory', {}, 'id'))); }
  assign(scope: number) {
    void this.run(async () => {
      await this.api.rpc('xae_set_scope_member', { p_scope: scope, p_user: this.personId, p_role: this.role || null });
      this.people.set(await this.api.list<Member>('xae_scope_members', { p_scope: scope }, 'id'));
      this.notice.set('Rol actualizado.');
    });
  }
  create(parent: number) {
    void this.run(async () => {
      await this.api.rpc('xae_create_scope', { p_parent: parent, p_kind: this.childKind, p_name: this.childName.trim() });
      this.childName = '';
      this.all.set(await this.scopes());
    });
  }
  updateLogo(event: Event, scope: number) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    void this.run(async () => {
      if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 3 * 1024 * 1024) {
        throw new Error('Selecciona un JPG o PNG de hasta 3 MB.');
      }
      const path = `${scope}/logo`;
      await this.api.upload('project-logos', path, file, true);
      this.logo.set(await this.api.signed('project-logos', path));
      this.notice.set('Logo actualizado.');
    });
  }
  pdf(report: TaskReport) { void this.run(() => this.downloadReport(report)); }
}
