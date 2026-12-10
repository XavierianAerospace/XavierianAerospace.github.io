import { Reveal } from '../../core/services/reveal';
import { NgTemplateOutlet } from '@angular/common';
import { Component, effect, input, signal, untracked } from '@angular/core';
import { RecordQr } from './record-qr';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Member, MemberView, Page, Scope, scopeKinds, TaskReport } from './workspace-data';

@Component({
  selector: 'xae-projects', standalone: true, imports: [Reveal, FormsModule, RouterLink, NgTemplateOutlet, RecordQr],
  templateUrl: './projects.view.html',
  styleUrl: './projects.view.scss',
  host: { '[class.projects-catalog]': '!scopeId()', '[class.project-details]': '!!scopeId()' },
})
export class ProjectsView extends MemberView {
  readonly scopeId = input<number | null>(null);
  readonly profile = this.api.profile;
  query = '';
  kindFilter = '';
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
  private catalogOwner: number | null = null;

  constructor() {
    super();
    void this.api.initialize().catch(() => null);
    effect(onCleanup => {
      const profile = this.profile();
      const scope = this.scopeId();
      if (profile && this.catalogOwner !== profile.id) {
        this.all.set([]);
        this.catalogOwner = profile.id;
      }
      if (profile) untracked(() => void this.load(scope));
      else {
        this.catalogOwner = null;
        this.all.set([]);
        this.people.set([]);
        this.directory.set([]);
        this.reportRows.set([]);
        this.logo.set('');
        this.loading.set(false);
        this.error.set('');
      }
      onCleanup(() => { this.generation++; });
    });
  }

  count(kind: string) { return this.children().filter(scope => scope.kind === kind).length; }
  visible() {
    if (this.scopeId()) return this.children();
    const query = this.query.trim().toLocaleLowerCase('es');
    return this.children().filter(scope => (!this.kindFilter || scope.kind === this.kindFilter) &&
      scope.name.toLocaleLowerCase('es').includes(query));
  }
  current() { return this.all().find(scope => scope.id === this.scopeId()); }
  children() { return this.all().filter(scope => (scope.parent_id ?? null) === this.scopeId()); }

  private async load(id = this.scopeId()) {
    const generation = ++this.generation;
    this.people.set([]); this.directory.set([]); this.reportRows.set([]); this.logo.set(''); this.error.set('');
    this.loading.set(true);
    try {
      const cached = this.all();
      const all = cached.length ? cached : await this.scopes();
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
