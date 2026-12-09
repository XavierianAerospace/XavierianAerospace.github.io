import { Component, HostListener, inject } from '@angular/core';
import { Feedback } from './core/services/feedback';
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

  @HostListener('document:click', ['$event'])
  onAction(event: MouseEvent) {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const action = event.target.closest('button, a[href], summary');
    if (action && !action.hasAttribute('data-audio-toggle')) this.feedback.play('tap');
  }
}