import { Reveal } from '../../core/services/reveal';
import { Component, computed, effect, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Member, MemberView } from './workspace-data';

@Component({
  selector: 'xae-members', standalone: true, imports: [Reveal, FormsModule, RouterLink],
  templateUrl: './members.view.html',
  styleUrl: '../members/members.component.scss',
  styles: `
    .member-card { cursor: default; }
    .member-card button { margin-top: 1rem; width: 100%; }
    dialog.modal-container { position: fixed; margin: auto; width: min(92vw, 620px); max-height: 85dvh; }
    dialog::backdrop { background: rgb(4 6 13 / 80%); }
    .modal-close { color: var(--color-text-primary); top: 1rem; right: 1rem; }
    .modal-role-badge { color: var(--color-accent-primary); }
  `,
})
export class MembersView extends MemberView {
  readonly profile = this.api.profile;
  readonly people = signal<Member[]>([]);
  readonly query = signal('');
  readonly area = signal('');
  readonly onlyLeads = signal(false);
  readonly selected = signal<Member | null>(null);
  readonly areas = computed(() => [...new Set(this.people().flatMap(person => person.subsistemas ?? []))]
    .sort((left, right) => left.localeCompare(right, 'es')));
  readonly visible = computed(() => {
    const term = this.query().trim().toLocaleLowerCase('es');
    const area = this.area();
    const onlyLeads = this.onlyLeads();
    return this.people().filter(person => this.memberName(person).toLocaleLowerCase('es').includes(term) &&
      (!area || person.subsistemas?.includes(area)) && (!onlyLeads || !!person.liderSubsistema));
  });

  constructor() {
    super();
    void this.api.initialize().catch(() => null);
    effect(onCleanup => {
      const profile = this.profile();
      this.people.set([]);
      this.error.set('');
      this.loading.set(!!profile);
      if (!profile) return;
      let current = true;
      onCleanup(() => { current = false; });
      void this.api.list<Member>('xae_directory', {}, 'id').then(people => {
        if (current) this.people.set(people);
      }).catch(() => {
        if (current) this.error.set('No se pudo consultar el directorio.');
      }).finally(() => {
        if (current) this.loading.set(false);
      });
    });
  }

  initials(person: Member) { return `${person.nombre.charAt(0)}${person.apellidos.charAt(0)}`.toUpperCase(); }
}
