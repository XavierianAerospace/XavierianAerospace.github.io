import { Reveal } from '../../core/services/reveal';
import { Component, CUSTOM_ELEMENTS_SCHEMA, input, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RecordQr } from './record-qr';
import { FormsModule } from '@angular/forms';
import { localDay, newRequest } from '../../core/services/portal-api';
import { MemberView } from './workspace-data';

export interface Asset {
  id: number; nombre: string; cantidad: number; kind?: string; has_photo?: boolean;
  available?: number; location_id?: number; location_label?: string; operating_system?: string;
  model_path?: string; qr_code?: string;
}
interface Reservation {
  id: string; name: string; quantity: number; member?: string; reserved_at: string;
  expires_at: string; until_date: string; status: 'active' | 'expired' | 'released';
}
interface Location { id: number; name: string; label: string; kind: string }

@Component({
  selector: 'xae-resources', standalone: true, imports: [Reveal, DatePipe, FormsModule, RecordQr], schemas: [CUSTOM_ELEMENTS_SCHEMA],
  styleUrl: '../printer/printer.component.scss',
  template: `
    <div class="printer-page">
    <header class="printer-header">
      <h1 class="page-title">Inventario</h1>
      <p class="page-subtitle">Equipos, materiales y apartados del laboratorio</p>
    </header>
    @if (error()) { <p class="portal-error" role="alert">{{ error() }}</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    @if (!scanned()) {
    <div xaeReveal class="status-section">
      <div class="status-card">
        <div class="printer-icon" aria-hidden="true">◇</div>
        <div class="printer-info portal-form">
          <div class="portal-actions">
        <button type="button" class="secondary" [disabled]="loading()" (click)="load()">Inventario</button>
        <button type="button" class="secondary" [disabled]="loading()" (click)="reservations(false)">Mis apartados</button>
        <button type="button" class="secondary" [disabled]="loading()" (click)="reservations(true)">Calendario de apartados</button>
        @if (admin()) { <button type="button" class="secondary" [disabled]="loading()" (click)="edit()">Agregar al inventario</button> }
      </div>
      @if (mode() === 'catalog') { <label>Buscar por nombre o QR<input type="search" [(ngModel)]="query"></label> }
      @if (mode() === 'calendar') { <label>Mes<input type="month" [(ngModel)]="month" (ngModelChange)="reservations(true)"></label> }
        </div>
      </div>
    </div>
    }
    @if (loading()) { <p role="status">Consultando inventario…</p> }
    <div class="content-grid">
    <section class="calendar-section">
      <h2 class="section-title">{{ mode() === 'catalog' ? 'Artículos' : mode() === 'calendar' ? 'Calendario de apartados' : 'Mis apartados' }}</h2>
    @if (mode() === 'catalog') {
      <div class="portal-grid portal-stack">
        @for (asset of filtered(); track asset.id) {
          <article class="portal-card">
            <h2>{{ asset.nombre }}</h2><p>{{ asset.location_label || 'Ubicación pendiente' }} · {{ asset.cantidad }} unidades</p>
            @if (asset.operating_system) { <p>{{ asset.operating_system }}</p> }
            @if (asset.available !== null && asset.available !== undefined) { <p>{{ asset.available }} disponibles para apartar</p> }
            <div class="portal-actions">
              <xae-record-qr kind="item" [recordId]="asset.id" [title]="asset.nombre" />
              <button type="button" class="secondary" [disabled]="loading()" (click)="show(asset)">Ver detalle</button>
              @if (admin()) { <button type="button" class="secondary" (click)="edit(asset)">Editar</button> }
            </div>
          </article>
        } @empty { @if (!loading() && !error()) { <p>No hay resultados.</p> } }
      </div>
    } @else {
      <ul class="portal-card portal-list portal-stack">
        @for (reservation of bookings(); track reservation.id) {
          <li><strong>{{ reservation.until_date }} · {{ reservation.name }}</strong>
            <p>{{ reservation.member }} · {{ reservation.quantity }} unidades · {{ remaining(reservation) }}</p>
            <p>Desde {{ reservation.reserved_at | date:'medium' }} hasta {{ reservation.expires_at | date:'medium' }}</p>
            @if (mode() === 'mine' && reservation.status === 'active') {
              <button type="button" class="secondary" [disabled]="loading()" (click)="release(reservation.id)">Liberar apartado</button>
            }
          </li>
        } @empty { @if (!loading() && !error()) { <li>No hay apartados.</li> } }
      </ul>
    }
    </section>
    <aside xaeReveal class="reservation-section">
    <h2 class="section-title">Detalle y reserva</h2>
    @if (selected(); as item) {
      <section class="portal-card">
        <div class="portal-actions"><h2>{{ item.nombre }}</h2><button type="button" class="secondary" (click)="selected.set(null)">Cerrar detalle</button></div>
        @if (photo()) { <img [src]="photo()" [alt]="item.nombre" width="280"> }
        @if (model()) {
          <model-viewer [attr.src]="model()" [attr.alt]="item.nombre" camera-controls auto-rotate></model-viewer>
        }
        @if (item.qr_code) { <p>Código QR {{ item.qr_code }}</p> }
        @if ((item.available ?? 0) > 0) {
          <form class="portal-form" #reservation="ngForm" (ngSubmit)="reserve(item)">
            <label>Cantidad<input type="number" name="quantity" required min="1" [max]="item.available!" [(ngModel)]="quantity"></label>
            <label>Hasta el día<input type="date" name="until" required [min]="today" [(ngModel)]="until"></label>
            <button type="submit" [disabled]="loading() || reservation.invalid">Apartar</button>
          </form>
        }
        @if (canPhoto()) { <label class="portal-form">Cambiar foto<input type="file" accept="image/jpeg,image/png" (change)="uploadPhoto($event, item.id)"></label> }
      </section>
    } @else {
      <p class="no-selection">Selecciona un artículo del inventario para ver sus detalles.</p>
    }
    </aside>
    </div>
    @if (editing()) {
      <form class="portal-card portal-form portal-editor" #form="ngForm" (ngSubmit)="save()">
        <h2>{{ editingId ? 'Editar artículo' : 'Nuevo artículo' }}</h2>
        <label>Nombre<input name="name" required maxlength="120" [(ngModel)]="name"></label>
        <label>Tipo<select name="type" [(ngModel)]="kind">
          <option value="tool">Equipo o herramienta</option><option value="material">Material</option>
        </select></label>
        <label>Cantidad<input type="number" name="qty" min="0" required [(ngModel)]="stock"></label>
        <label>Ubicación<select name="loc" required [(ngModel)]="locationId">
          <option [ngValue]="null">Seleccionar</option>
          @for (location of locations(); track location.id) { <option [ngValue]="location.id">{{ location.label }}</option> }
        </select></label>
        @if (kind === 'tool') { <label>Sistema operativo<input name="os" maxlength="80" [(ngModel)]="os"></label> }
        <button type="submit" [disabled]="loading() || form.invalid">Guardar inventario</button>
        <button type="button" class="secondary" (click)="editing.set(false)">Cancelar</button>
      </form>
    }
    </div>
  `,
  styles: `
    model-viewer { width: 100%; height: 260px; background: #101322; }
    .content-grid > * { min-width: 0; }
    .calendar-section .portal-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); }
    @media (max-width: 540px) {
      .status-card { padding: 1rem; }
      .printer-icon { display: none !important; }
    }
  `,
})
export class ResourcesView extends MemberView implements OnInit {
  readonly mode = signal('catalog');
  readonly catalog = signal<Asset[]>([]);
  readonly selected = signal<Asset | null>(null);
  readonly photo = signal('');
  readonly model = signal('');
  readonly bookings = signal<Reservation[]>([]);
  readonly locations = signal<Location[]>([]);
  readonly editing = signal(false);
  readonly today = this.localDay(new Date());
  month = this.today.slice(0, 7);
  query = '';
  quantity = 1;
  until = this.today;
  name = '';
  kind = 'tool';
  stock = 1;
  os = '';
  locationId: number | null = null;
  editingId: number | null = null;
  private request = newRequest();
  readonly scanned = input<Asset>();
  ngOnInit() {
    const asset = this.scanned();
    if (!asset) return this.load();
    this.catalog.set([asset]);
    this.show(asset);
  }
  admin() { return this.api.profile()?.role === 'superuser'; }
  canPhoto() { return this.admin() || this.api.profile()?.can_manage_inventory_photos; }
  filtered() {
    const query = this.query.trim().toLowerCase();
    return this.catalog().filter(row => row.nombre.toLowerCase().includes(query) || row.qr_code?.toLowerCase().includes(query));
  }
  load() { void this.run(async () => { this.mode.set('catalog'); await this.read(); }); }
  private async read() {
    const rows = await this.api.list<Asset>('xae_inventory_catalog', {}, 'id');
    const scanned = this.scanned();
    this.catalog.set(scanned ? rows.filter(item => item.id === scanned.id) : rows);
  }
  show(item: Asset) {
    void this.run(async () => {
      this.selected.set(item); this.photo.set(''); this.model.set(''); this.request = newRequest();
      const [photo, model] = await Promise.all([
        item.has_photo ? this.api.signed('inventory-photos', `${item.id}/photo`) : '',
        item.model_path ? this.api.signed('inventory-models', item.model_path).catch(() => '') : '',
      ]);
      this.photo.set(photo);
      if (model) {
        await import('@google/model-viewer');
        this.model.set(model);
      }
    });
  }
  reserve(item: Asset) {
    void this.run(async () => {
      await this.api.rpc('xae_reserve_tool', { p_item: item.id, p_quantity: this.quantity, p_until: this.until, p_request: this.request });
      this.request = newRequest();
      this.selected.set(null);
      await this.read();
      this.notice.set('Herramienta apartada.');
    });
  }
  reservations(calendar: boolean) {
    void this.run(async () => {
      this.selected.set(null);
      this.mode.set(calendar ? 'calendar' : 'mine');
      await this.readReservations(calendar);
    });
  }
  private async readReservations(calendar: boolean) {
    if (calendar) {
      const [year, month] = this.month.split('-').map(Number);
      this.bookings.set(await this.api.list<Reservation>('xae_inventory_reservation_calendar', {
        p_from: `${this.month}-01`, p_to: localDay(new Date(year, month, 0)),
      }));
    } else this.bookings.set(await this.api.list<Reservation>('xae_my_tool_reservations'));
  }
  release(id: string) {
    void this.run(async () => {
      await this.api.rpc('xae_release_tool_reservation', { p_reservation: id });
      await this.readReservations(false);
      this.notice.set('Apartado liberado.');
    });
  }
  remaining(booking: Reservation) {
    if (booking.status === 'released') return 'Liberado';
    const mins = Math.floor((Date.parse(booking.expires_at) - Date.now()) / 60_000);
    if (mins < 0) return 'Vencido';
    return `Quedan ${Math.floor(mins / 1440)} d ${Math.floor(mins / 60) % 24} h ${mins % 60} min`;
  }
  edit(item?: Asset) {
    void this.run(async () => {
      if (!this.locations().length) this.locations.set(await this.api.list<Location>('xae_lab_locations'));
      this.editingId = item?.id ?? null; this.name = item?.nombre ?? ''; this.stock = item?.cantidad ?? 1;
      this.kind = item?.kind ?? 'tool'; this.os = item?.operating_system ?? '';
      this.locationId = item?.location_id ?? null;
      this.editing.set(true);
    });
  }
  save() {
    void this.run(async () => {
      await this.api.rpc('xae_save_inventory_asset', { p_item: this.editingId, p_name: this.name.trim(), p_kind: this.kind,
        p_quantity: this.stock, p_location: this.locationId, p_os: this.os || null });
      this.editing.set(false);
      await this.read();
      this.notice.set('Inventario actualizado.');
    });
  }
  uploadPhoto(event: Event, id: number) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    void this.run(async () => {
      if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 3 * 1024 * 1024) throw new Error('Selecciona JPG o PNG de hasta 3 MB.');
      await this.api.upload('inventory-photos', `${id}/photo`, file, true);
      this.photo.set(await this.api.signed('inventory-photos', `${id}/photo`));
    });
  }
}
