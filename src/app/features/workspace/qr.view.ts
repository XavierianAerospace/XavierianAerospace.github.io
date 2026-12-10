import { Reveal } from '../../core/services/reveal';
import { Component, DestroyRef, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Feedback } from '../../core/services/feedback';
import { DocumentsView, Template } from './documents.view';
import { Asset, ResourcesView } from './resources.view';
import { RecordKind, RecordQr, recordCode, recordLabels } from './record-qr';
import { TaskEvidenceView } from './task-evidence.view';
import { MemberView, Task, TaskReport } from './workspace-data';

interface DocumentRow { storage_path?: string; answers?: Record<string, unknown> }
interface Resolved {
  kind: RecordKind; id: string; code: string; title: string; detail?: string;
  record: Asset | Task | TaskReport | Template | DocumentRow;
}

@Component({
  standalone: true,
  imports: [Reveal, RouterLink, RecordQr, ResourcesView, DocumentsView, TaskEvidenceView],
  templateUrl: './qr.view.html',
  styleUrl: './qr.view.scss',
})
export class QrView extends MemberView {
  private readonly feedback = inject(Feedback);
  private readonly router = inject(Router);
  private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  private readonly canvas = document.createElement('canvas');
  private readonly route = inject(ActivatedRoute);
  private stream?: MediaStream;
  private activeVideo?: HTMLVideoElement;
  private timer?: number;
  private generation = 0;
  readonly scanning = signal(false);
  readonly result = signal<Resolved | null>(null);
  readonly labels = recordLabels;
  readonly code = this.route.snapshot.paramMap.get('code');
  readonly ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  constructor() {
    super();
    inject(DestroyRef).onDestroy(() => this.stop());
    if (this.code) this.resolve();
  }

  @HostListener('document:visibilitychange')
  hidden() { if (document.hidden) this.stop(); }

  stop() {
    this.generation++;
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = undefined;
    if (this.activeVideo) this.activeVideo.srcObject = null;
    this.activeVideo = undefined;
    this.scanning.set(false);
  }

  async scan() {
    if (this.scanning() || this.loading()) return;
    this.error.set('');
    this.scanning.set(true);
    const generation = ++this.generation;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false,
      });
      if (generation !== this.generation) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      this.stream = stream;
      const video = this.activeVideo = this.video().nativeElement;
      video.srcObject = stream;
      await video.play();
      const { default: decode } = await import('jsqr');
      const frame = () => {
        if (generation !== this.generation) return;
        if (!stream.active) {
          this.stop();
          this.error.set('Se interrumpió la cámara. Vuelve a iniciarla.');
          return;
        }
        try {
          if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
            const pixels = this.pixels(video, video.videoWidth, video.videoHeight);
            const hit = decode(pixels.data, pixels.width, pixels.height);
            if (hit) return this.submit(hit.data);
          }
        } catch {
          this.stop();
          this.error.set('No se pudo leer la cámara. Prueba con una imagen.');
          return;
        }
        this.timer = window.setTimeout(frame, 150);
      };
      frame();
    } catch {
      if (generation !== this.generation) return;
      this.stop();
      this.error.set('No fue posible abrir la cámara. Permite el acceso o selecciona una imagen.');
    }
  }

  private pixels(source: CanvasImageSource, width: number, height: number) {
    const scale = Math.min(1, 960 / Math.max(width, height));
    this.canvas.width = Math.max(1, Math.round(width * scale));
    this.canvas.height = Math.max(1, Math.round(height * scale));
    const context = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('El navegador no permite leer imágenes.');
    context.drawImage(source, 0, 0, this.canvas.width, this.canvas.height);
    return context.getImageData(0, 0, this.canvas.width, this.canvas.height);
  }

  image(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.stop();
    const generation = this.generation;
    void this.run(async () => {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
        throw new Error('Selecciona una imagen PNG, JPG o WebP de hasta 10 MB.');
      }
      const image = new Image();
      image.src = URL.createObjectURL(file);
      try {
        await image.decode();
        const { default: decode } = await import('jsqr');
        if (generation !== this.generation) return;
        const pixels = this.pixels(image, image.naturalWidth, image.naturalHeight);
        const hit = decode(pixels.data, pixels.width, pixels.height);
        if (!hit) throw new Error();
        this.submit(hit.data);
      } catch {
        throw new Error('No se encontró un QR legible. Prueba con otra imagen.');
      } finally { URL.revokeObjectURL(image.src); }
    });
  }

  submit(raw: string) {
    this.stop();
    const code = recordCode(raw);
    if (!code) {
      this.error.set('El código no corresponde a un registro de XAE.');
      this.feedback.play('error');
      return;
    }
    void this.router.navigate(['/qr', code]);
  }

  resolve() {
    void this.run(async () => {
      const code = recordCode(this.code ?? '');
      this.result.set(null);
      if (!code) throw new Error('Código inválido.');
      const data = await this.api.rpc<Resolved | null>('xae_resolve_qr', { p_code: code });
      if (!data || !data.record || !Object.hasOwn(recordLabels, data.kind)) {
        this.feedback.play('error');
        throw new Error('El registro ya no está disponible o tu cuenta no tiene acceso.');
      }
      this.result.set(data);
      this.feedback.play('success');
    });
  }

  openApp(item: Resolved) {
    const id = item.code;
    if (!id || recordCode(id) !== id || id.includes(':')) {
      this.error.set('Vuelve a escanear el código desde XAEApp.');
      return;
    }
    location.assign('xaeapp://record/' + id);
  }

  asAsset(item: Resolved) { return item.record as Asset; }
  asTask(item: Resolved) { return item.record as Task; }
  asReport(item: Resolved) { return item.record as TaskReport; }
  asForm(item: Resolved) { return item.record as Template; }
  asDocument(item: Resolved) { return item.record as DocumentRow; }
  answers(item: Resolved) {
    return Object.entries(this.asDocument(item).answers ?? {}).map(([field, value]) => {
      const file = value && typeof value === 'object' ? value as { file_name?: string; storage_path?: string } : null;
      return { field, text: file?.file_name ?? (file ? 'Archivo adjunto' : String(value ?? '')), path: file?.storage_path };
    });
  }
  openDocument(path: string) {
    if (typeof path !== 'string' || !/^[\w./-]+$/.test(path) || path.includes('..')) {
      this.error.set('La ruta del archivo no es válida.');
      return;
    }
    void this.run(() => this.openFile('form-files', path));
  }
}
