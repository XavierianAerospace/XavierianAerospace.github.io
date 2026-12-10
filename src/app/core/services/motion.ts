import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Motion {
  private readonly document = inject(DOCUMENT);
  private readonly storageKey = 'xae-motion';
  readonly preference = signal('system');

  constructor() {
    try { this.apply(this.document.defaultView?.localStorage.getItem(this.storageKey)); }
    catch { /* The operating-system preference remains available. */ }
  }

  set(value: string) {
    this.apply(value);
    try { this.document.defaultView?.localStorage.setItem(this.storageKey, this.preference()); }
    catch { /* The setting remains active for this session. */ }
  }

  get enabled() {
    const value = this.preference();
    return value === 'full' || (value === 'system' &&
      !this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }

  private apply(value: string | null | undefined) {
    const mode = value === 'full' || value === 'reduced' ? value : 'system';
    this.preference.set(mode);
    this.document.documentElement.dataset['motion'] = mode;
  }
}
