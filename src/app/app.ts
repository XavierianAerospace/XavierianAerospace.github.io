import { Component, HostListener, inject } from '@angular/core';
import { Feedback } from './core/services/feedback';
import { Motion } from './core/services/motion';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class AppComponent {
  title = 'xae-web-app';
  private readonly feedback = inject(Feedback);
  private readonly motion = inject(Motion);

  @HostListener('document:click', ['$event'])
  onAction(event: MouseEvent) {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const action = event.target.closest('button, a[href], summary');
    if (action && !action.hasAttribute('data-audio-toggle')) this.feedback.play('tap');
  }

  @HostListener('document:change', ['$event'])
  onSelection(event: Event) {
    const input = event.target;
    if (!this.motion.enabled || !(input instanceof HTMLSelectElement)) return;
    input.animate?.([
      { outline: '1px solid #00ffff90', outlineOffset: '4px' },
      { outline: '1px solid #00ffff00', outlineOffset: '7px' },
    ], { duration: 440, easing: 'ease-out' });
  }
}
