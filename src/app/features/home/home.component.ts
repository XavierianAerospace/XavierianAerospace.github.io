import { Reveal } from '../../core/services/reveal';
import { Component, effect, inject, signal } from '@angular/core';
import { LabMark } from '../../shared/components/lab-mark';
import { Feedback } from '../../core/services/feedback';
import { RouterLink } from '@angular/router';
import { PortalApi } from '../../core/services/portal-api';
import { Scope, scopeKinds } from '../workspace/workspace-data';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [Reveal, LabMark, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent {
  readonly api = inject(PortalApi);
  readonly feedback = inject(Feedback);
  readonly projects = signal<Scope[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal(false);
  readonly scopeKinds = scopeKinds;

  constructor() {
    effect(onCleanup => {
      const profile = this.api.profile();
      this.projects.set([]);
      this.loadError.set(false);
      this.loading.set(!!profile);
      if (!profile) return;
      let current = true;
      onCleanup(() => { current = false; });
      void this.api.list<Scope>('xae_scope_catalog', {}, 'id').then(scopes => {
        if (current) this.projects.set(scopes.filter(scope => scope.kind === 'project' && !scope.parent_id));
      }).catch(() => {
        if (current) this.loadError.set(true);
      }).finally(() => {
        if (current) this.loading.set(false);
      });
    });
  }
}
