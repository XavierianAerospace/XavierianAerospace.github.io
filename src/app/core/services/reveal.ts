import { AfterViewInit, Directive, DestroyRef, ElementRef, inject } from '@angular/core';
import { Motion } from './motion';

@Directive({ selector: '[xaeReveal]' })
export class Reveal implements AfterViewInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly motion = inject(Motion);
  private readonly destroyRef = inject(DestroyRef);

  ngAfterViewInit() {
    if (!this.motion.enabled || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      if (!this.motion.enabled) return;
      const animation = this.host.animate?.([
        { opacity: .65, translate: '0 12px' },
        { opacity: 1, translate: '0 0' },
      ], { duration: 420, easing: 'cubic-bezier(.2,.75,.25,1)' });
      this.destroyRef.onDestroy(() => animation?.cancel());
    }, { threshold: .01 });
    observer.observe(this.host);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }
}
