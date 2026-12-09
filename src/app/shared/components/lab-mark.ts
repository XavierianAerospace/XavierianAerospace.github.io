import { Component, DestroyRef, HostListener, inject, output, signal } from '@angular/core';
import { Feedback } from '../../core/services/feedback';
import { messageOf, newRequest, PortalApi } from '../../core/services/portal-api';

type Reader = EventTarget & { scan(options: { signal: AbortSignal }): Promise<void> };
interface RecordData { recordType: string; data?: DataView }
interface Mark { action: 'entry' | 'exit'; at: string }

@Component({
  selector: 'xae-lab-mark',
  standalone: true,
  template: `
    <div class="portal-actions">
      @if (scanning()) {
        <button class="secondary" type="button" (click)="stop()">Cancelar lectura</button>
      } @else {
        <button class="secondary" type="button" [disabled]="saving()" (click)="scan()">
          <span class="clock" aria-hidden="true"></span>{{ saving() ? 'Registrando…' : 'Entrada / salida' }}
        </button>
      }
    </div>
    @if (scanning()) { <p class="listening" role="status">Acerca el teléfono a la etiqueta NFC del laboratorio.</p> }
    @if (message()) { <p role="status">{{ message() }}</p> }
    @if (error()) { <p class="portal-error" role="alert">{{ error() }}</p> }
  `,
  styles: `
    :host { display: block; }
    .portal-actions { justify-content: center; }
    p { margin-top: .5rem; max-width: 36ch; }
    .clock { width: 1.1rem; height: 1.1rem; border: 1.6px solid currentColor; border-radius: 50%; margin-right: .65rem; position: relative; }
    .clock::before { content: ''; position: absolute; top: 15%; left: 44%; width: 30%; height: 35%; border-left: 1.5px solid; border-bottom: 1.5px solid; }
    .listening { color: var(--color-accent-primary); animation: breathe 1.3s ease-in-out infinite alternate; }
    @keyframes breathe { to { text-shadow: 0 0 12px #00ffffaa; } }
  `,
})
export class LabMark {
  private readonly api = inject(PortalApi);
  private readonly feedback = inject(Feedback);
  readonly marked = output<void>();
  readonly scanning = signal(false);
  readonly saving = signal(false);
  readonly message = signal('');
  readonly error = signal('');
  private controller?: AbortController;
  private attempt?: { token: string; request: string; user: number };
  private timeout?: number;

  constructor() { inject(DestroyRef).onDestroy(() => this.stop()); }

  @HostListener('document:visibilitychange')
  hide() { if (document.hidden) this.stop(); }

  stop() {
    clearTimeout(this.timeout);
    this.controller?.abort();
    this.scanning.set(false);
  }

  async scan() {
    const user = this.api.profile()?.id;
    if (this.scanning() || this.saving() || !user) return;
    this.error.set('');
    this.message.set('');
    const NDEFReader = (window as unknown as { NDEFReader?: new () => Reader }).NDEFReader;
    if (!NDEFReader) {
      this.message.set('Este navegador no admite NFC. Abre XAEApp en el teléfono y toca Entrada / salida.');
      return;
    }
    const controller = this.controller = new AbortController();
    const options = { once: true, signal: controller.signal };
    this.scanning.set(true);
    try {
      const reader = new NDEFReader();
      reader.addEventListener('reading', event => {
        this.stop();
        const records = (event as Event & { message: { records: RecordData[] } }).message.records;
        const tag = records.find(record => record.recordType === 'xaeapp:attendance' && record.data?.byteLength === 64);
        const token = tag?.data ? new TextDecoder().decode(tag.data) : '';
        if (!/^[a-f0-9]{64}$/.test(token)) {
          this.error.set('Usa la etiqueta NFC del laboratorio.');
          this.feedback.play('error');
          return;
        }
        void this.register(token, user);
      }, options);
      reader.addEventListener('readingerror', () => {
        this.stop();
        this.error.set('No se pudo leer la etiqueta. Vuelve a acercar el teléfono.');
      }, options);
      await reader.scan({ signal: controller.signal });
      if (!controller.signal.aborted) this.timeout = window.setTimeout(() => {
        this.stop();
        this.message.set('Lectura finalizada. Puedes volver a intentarlo.');
      }, 30000);
    } catch {
      if (controller.signal.aborted) return;
      this.stop();
      this.error.set('Activa NFC y permite la lectura en el navegador, o marca desde XAEApp.');
    }
  }

  private async register(token: string, user: number) {
    if (this.api.profile()?.id !== user || this.saving()) return;
    this.saving.set(true);
    const request = this.attempt?.token === token && this.attempt.user === user ? this.attempt.request : newRequest();
    this.attempt = { token, user, request };
    try {
      const result = await this.api.rpc<Mark>('xae_mark_lab_attendance', { p_token: token, p_request: request });
      this.attempt = undefined;
      const time = new Date(result.at).toLocaleTimeString('es-CO', {hour: '2-digit', minute: '2-digit'});
      this.message.set((result.action === 'entry' ? 'Entrada' : 'Salida') + ' registrada · ' + time);
      this.feedback.play('success');
      this.marked.emit();
    } catch (error) {
      this.error.set(messageOf(error));
      this.feedback.play('error');
    } finally { this.saving.set(false); }
  }
}
