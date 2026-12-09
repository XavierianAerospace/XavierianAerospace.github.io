import { Component, inject, input, signal } from '@angular/core';
import QRCode from 'qrcode';
import { Feedback } from '../../core/services/feedback';
import { PortalApi } from '../../core/services/portal-api';

export const qrBase = 'https://xavierianaerospace.vercel.app/qr/';
export type RecordKind = 'item' | 'task' | 'report' | 'form' | 'submission' | 'document';
export const recordLabels: Record<RecordKind, string> = {
  item: 'Inventario', task: 'Tarea', report: 'Informe', form: 'Formulario', submission: 'Envío', document: 'Documento',
};

export function recordCode(raw: string): string | null {
  const text = raw.trim();
  const code = text.startsWith(qrBase) ? text.slice(qrBase.length) : text;
  const match = /^(XAE-EQUIPO:)?([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.exec(code);
  if (!match || (match[1] && text !== code)) return null;
  return (match[1] ? 'XAE-EQUIPO:' : '') + match[2].toLowerCase();
}

@Component({
  selector: 'xae-record-qr',
  standalone: true,
  template: `
    <button class="secondary" type="button" (click)="show(dialog)" [attr.aria-label]="'Ver QR de ' + title()">Ver QR</button>
    <dialog #dialog aria-label="Código QR" (close)="dismiss()">
      <header><span>{{ labels[kind()] }}</span><button type="button" aria-label="Cerrar código" (click)="dialog.close()">×</button></header>
      <h2>{{ title() }}</h2>
      @if (image()) {
        <img [src]="image()" [alt]="'Código QR de ' + title()" width="288" height="288">
        <div class="portal-actions">
          <a class="portal-button" [href]="image()" [download]="'XAE-' + kind() + '-' + recordId() + '.png'">Descargar PNG</a>
          <button type="button" class="secondary" (click)="copy()">Copiar enlace</button>
        </div>
        @if (manual()) { <input readonly aria-label="Enlace del registro" [value]="url()" (focus)="link.select()" #link> }
      }
      @if (message()) { <p role="status">{{ message() }}</p> }
    </dialog>
  `,
  styles: `
    dialog { position: fixed; inset: 0; margin: auto; width: min(92vw, 400px); max-height: 90dvh; overflow: auto;
      color: var(--color-text-primary); background: #121323; padding: 1.25rem; border: 1px solid #00ffff99;
      border-radius: 10px; box-shadow: 0 12px 72px #000a; text-align: center; }
    dialog[open] { animation: reveal 170ms ease-out; }
    dialog::backdrop { background: #050512cc; }
    header { display: flex; justify-content: space-between; align-items: center; color: var(--color-accent-primary); }
    header button { font-size: 1.5rem; color: inherit; background: none; width: 44px; height: 44px; border: 0; cursor: pointer; }
    h2 { font-size: 1.2rem; overflow-wrap: anywhere; }
    img { display: block; width: min(100%, 288px); height: auto; margin: 1rem auto; image-rendering: pixelated; }
    .portal-actions { justify-content: center; }
    p, input { margin-top: .75rem; }
    input { width: 100%; padding: .5rem; }
    @keyframes reveal { from { transform: translateY(6px); opacity: .3; } }
  `,
})
export class RecordQr {
  private readonly api = inject(PortalApi);
  private readonly feedback = inject(Feedback);
  readonly kind = input.required<RecordKind>();
  readonly recordId = input.required<string | number>();
  readonly title = input.required<string>();
  readonly labels = recordLabels;
  readonly image = signal('');
  readonly url = signal('');
  readonly message = signal('');
  readonly manual = signal(false);
  private generation = 0;

  dismiss() {
    this.generation++;
    this.image.set('');
    this.url.set('');
    this.manual.set(false);
    this.message.set('');
  }

  async show(dialog: HTMLDialogElement) {
    this.dismiss();
    const generation = this.generation;
    this.message.set('Preparando código…');
    dialog.showModal();
    try {
      const id = await this.api.rpc<string | null>('xae_record_qr', {
        p_kind: this.kind(), p_id: String(this.recordId()),
      });
      if (!id || recordCode(id) !== id || id.includes(':')) throw new Error();
      const url = qrBase + id;
      const png = await QRCode.toDataURL(url, { width: 768, margin: 4, errorCorrectionLevel: 'M' });
      if (generation !== this.generation) return;
      this.url.set(url);
      this.image.set(png);
      this.message.set('');
      this.feedback.play('success');
    } catch {
      if (generation !== this.generation) return;
      this.message.set('El código no está disponible. Revisa tu conexión y los permisos del registro.');
      this.feedback.play('error');
    }
  }

  async copy() {
    try {
      await navigator.clipboard.writeText(this.url());
      this.message.set('Enlace copiado.');
    } catch {
      this.manual.set(true);
      this.message.set('Selecciona y copia el enlace.');
    }
  }
}
