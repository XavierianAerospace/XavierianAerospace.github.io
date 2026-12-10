import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Motion {
  private readonly document = inject(DOCUMENT);
  private readonly storageKey = 'xae-motion';
  readonly preference = signal('full');

  constructor() {
    let saved: string | null | undefined;
    try { saved = this.document.defaultView?.localStorage.getItem(this.storageKey); }
    catch { /* Use the portal default when storage is unavailable. */ }
    this.apply(saved);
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
    const mode = value === 'system' || value === 'reduced' ? value : 'full';
    this.preference.set(mode);
    this.document.documentElement.dataset['motion'] = mode;
  }
}
