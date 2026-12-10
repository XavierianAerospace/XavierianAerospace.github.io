import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class Feedback {
  readonly enabled = signal(true);
  private audio?: AudioContext;

  constructor() {
    try { this.enabled.set(localStorage.getItem('xae-sound') !== 'off'); } catch { /* Private browsing */ }
  }

  toggle() {
    this.enabled.update(value => !value);
    try { localStorage.setItem('xae-sound', this.enabled() ? 'on' : 'off'); } catch { /* Session only */ }
    if (this.enabled()) this.play('success');
  }

  play(cue: 'tap' | 'success' | 'error') {
    if (!this.enabled() || typeof AudioContext === 'undefined') return;
    try {
      if (!this.audio && cue !== 'tap' && !navigator.userActivation?.isActive) return;
      const audio = this.audio ??= new AudioContext();
      if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
      const tones = cue === 'tap' ? [740] : cue === 'success' ? [740, 1109] : [440, 330];
      tones.forEach((hz, index) => {
        const start = audio.currentTime + index * 0.066;
        const stop = start + (cue === 'tap' ? 0.046 : 0.085);
        const wave = audio.createOscillator();
        const gain = audio.createGain();
        wave.frequency.value = hz;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.04, start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, stop);
        wave.connect(gain).connect(audio.destination);
        wave.start(start);
        wave.stop(stop);
      });
    } catch { /* Audio is optional when the browser restricts playback. */ }
  }
}
