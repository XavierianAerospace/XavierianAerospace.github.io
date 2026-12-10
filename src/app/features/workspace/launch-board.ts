import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Motion } from '../../core/services/motion';
import { Reveal } from '../../core/services/reveal';

export interface Launch {
  id: string;
  code: string;
  net: string;
  precision?: string | null;
  name?: string | null;
  mission?: string | null;
  provider?: string | null;
  rocket?: string | null;
  provider_logo?: string | null;
  rocket_image?: string | null;
  purpose?: string | null;
  description?: string | null;
  status?: string | null;
  location?: string | null;
}

const dayFormat = new Intl.DateTimeFormat('es-CO', { weekday: 'short', month: 'short', day: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit' });
const knownDay = new Set(['MIN', 'HR', 'DAY']);

@Component({
  selector: 'xae-launch-board',
  imports: [RouterLink, Reveal],
  templateUrl: './launch-board.html',
  styleUrl: './launch-board.scss',
})
export class LaunchBoard {
  private readonly injector = inject(Injector);
  private readonly motion = inject(Motion);
  private readonly featuredCard = viewChild<ElementRef<HTMLElement>>('featuredCard');
  readonly launches = input.required<Launch[]>();
  readonly todayOnly = input(false);
  private readonly choice = signal<string | null>(null);
  readonly featured = computed(() =>
    this.launches().find(launch => this.key(launch) === this.choice()) ?? this.launches()[0],
  );
  readonly agenda = computed(() => this.launches().slice(0, 4));
  readonly related = computed(() => this.launches().filter(launch => launch !== this.featured()));
  readonly key = (launch: Launch) => launch.id || launch.code;
  readonly title = (launch: Launch) => launch.mission || launch.name || launch.rocket || launch.code;

  select(launch: Launch) {
    if (launch === this.featured()) return;
    this.choice.set(this.key(launch));
    afterNextRender(() => {
      const card = this.featuredCard()?.nativeElement;
      if (!card) return;
      const { top } = card.getBoundingClientRect();
      if (top < 0) card.scrollIntoView({ block: 'start', behavior: this.motion.enabled ? 'smooth' : 'auto' });
    }, { injector: this.injector });
  }

  day(launch: Launch) {
    const date = new Date(launch.net);
    return knownDay.has(launch.precision ?? '') && Number.isFinite(date.getTime())
      ? dayFormat.format(date) : 'Fecha por confirmar';
  }

  time(launch: Launch) {
    const date = new Date(launch.net);
    return launch.precision === 'MIN' && Number.isFinite(date.getTime())
      ? timeFormat.format(date) : '';
  }

  image(value?: string | null) { return value?.startsWith('https://') ? value : null; }

  hideImage(event: Event) { (event.target as HTMLImageElement).hidden = true; }
}
