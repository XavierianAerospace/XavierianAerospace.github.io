import { Component, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import QRCode from 'qrcode';
import { newRequest } from '../../core/services/portal-api';
import { MemberView } from './workspace-data';

interface Program { name: string; semester: number; base_semester?: number }
interface Personal { birth_date: string | null; photo: boolean; programs: Program[] }
interface Credential { token: string; name: string; rank: string; member_number: number; expires_at: string }
interface GitHub { enabled: boolean; login?: string; user_code?: string; state?: string }

@Component({
  selector: 'xae-profile', standalone: true, imports: [DatePipe, FormsModule, RouterLink],
  template: `
    @if (error()) { <p role="alert" class="portal-error">{{ error() }}</p> }
    @if (notice()) { <p role="status">{{ notice() }}</p> }
    @if (profile(); as user) {
      <div class="portal-card portal-stack">
        <div class="portal-actions">
          @if (photo()) { <img [src]="photo()" alt="Foto de perfil" class="portrait"> }
          <div><h2>{{ user.nombre }} {{ user.apellidos }}</h2><p>{{ user.rango }} · {{ user.email }}</p>
            @if (user.fechaUnion) { <p>Ingreso {{ user.fechaUnion }}</p> }</div>
          <button type="button" class="secondary coin" (click)="credentialQr()"
            [disabled]="loading()" aria-label="Mostrar u ocultar credencial digital">
            <img src="assets/images/logo.svg" width="52" height="52" alt="">
          </button>
        </div>
        <div class="portal-grid metrics">
          <p><strong>{{user.tareasCompletadas}}</strong>Tareas completadas</p>
          <p><strong>{{user.tareasCreadas}}</strong>Tareas creadas</p>
          <p><strong>{{user.horasTrabajadas}}</strong>Horas registradas</p>
        </div>
        <p>{{ user.subsistemas?.join(' · ') }}</p>
        @if (credential(); as card) {
          <h3>Credencial digital · XAE-{{ (card.member_number || user.id).toString().padStart(6, '0') }}</h3>
          <img [src]="card.qr" alt="Código QR de la credencial" width="168" height="168">
          <p>Vence {{ card.expires_at | date:'short' }}</p>
        }
      </div>
      <div class="portal-grid">
        <form class="portal-card portal-form" (ngSubmit)="save()">
          <h3>Ficha del miembro</h3>
          <label>Nombre<input name="first" required maxlength="100" [(ngModel)]="first"></label>
          <label>Apellidos<input name="last" required maxlength="100" [(ngModel)]="last"></label>
          <label>Fecha de nacimiento<input type="date" name="birth" [(ngModel)]="birth"></label>
          @for (program of programs; track $index; let i = $index) {
            <div class="portal-grid">
              <label>Carrera<input [name]="'degree'+i" required maxlength="120" [(ngModel)]="program.name"></label>
              <label>Semestre<input type="number" [name]="'semester'+i" required min="1" max="20" [(ngModel)]="program.semester"></label>
            </div>
            <button type="button" class="secondary" (click)="programs.splice(i, 1)">Quitar carrera</button>
          }
          <button type="button" class="secondary" [disabled]="programs.length >= 8" (click)="programs.push({name:'',semester:1})">Agregar carrera</button>
          <label>Foto de perfil<input type="file" accept="image/jpeg,image/png" (change)="upload($event)"></label>
          <button type="submit" [disabled]="loading()">Guardar perfil</button>
        </form>
        <div class="portal-stack">
          <form class="portal-card portal-form" (ngSubmit)="hours()">
            <h3>Registrar horas</h3>
            <label>Fecha<input type="date" name="day" required [(ngModel)]="workedOn"></label>
            <label>Horas<input type="number" name="hours" min="1" max="24" required [(ngModel)]="workedHours"></label>
            <label>Nota<textarea name="notes" required maxlength="500" [(ngModel)]="workNotes"></textarea></label>
            <button type="submit" [disabled]="loading()">Registrar</button>
          </form>
          <section class="portal-card portal-form">
            <h3>GitHub</h3>
            @if (github()?.login) { <p>{{ github()?.login }}</p> }
            @if (github()?.user_code; as code) {
              <p>Código de GitHub <strong>{{ code }}</strong></p>
              <a href="https://github.com/login/device" target="_blank" rel="noopener noreferrer">Autorizar en GitHub</a>
              <button type="button" class="secondary" [disabled]="loading()" (click)="githubAction('poll')">Verificar autorización</button>
            } @else {
              <button type="button" class="secondary" [disabled]="loading()" (click)="githubAction(github()?.enabled ? 'begin' : 'status')">
                {{ github()?.enabled ? 'Vincular GitHub' : 'Consultar cuenta de GitHub' }}
              </button>
            }
            <a routerLink="/recuperar">Cambiar contraseña por código</a>
          </section>
          <form class="portal-card portal-form" (ngSubmit)="verify()">
            <h3>Verificar credencial</h3>
            <label>Código de la credencial<input name="credential" required maxlength="80" [(ngModel)]="lookup"></label>
            <button type="submit" class="secondary" [disabled]="loading()">Verificar</button>
            @if (verified(); as valid) { <p>{{ valid.name }} · {{ valid.rank }}</p> }
          </form>
        </div>
      </div>
      @if (user.can_issue_member_invites) {
        <form class="portal-card portal-form portal-stack" (ngSubmit)="invite()">
          <h3>Invitaciones</h3>
          <label>Número de personas<input type="number" name="capacity" required min="1" max="2147483647" [(ngModel)]="capacity"></label>
          <button type="submit" [disabled]="loading()">Generar enlace</button>
          @if (invitation()) {
            <label>Enlace<input readonly [value]="invitation()"></label>
            <button type="button" class="secondary" (click)="copyInvite()">Copiar enlace</button>
          }
        </form>
      }
    }
  `,
  styles: `
    .portrait { width:70px; height:70px; border-radius:12px; object-fit:cover; }
    .coin { margin-inline-start:auto; }
    .coin img { animation:spin 5s linear infinite; }
    @keyframes spin { to { transform:rotateY(360deg); } }
    @media(prefers-reduced-motion:reduce) { .coin img { animation:none; } }
    .metrics p { border:1px solid #424861; border-radius:5px; padding:10px; text-align:center; }
    .metrics strong { display:block; color:var(--color-accent-primary); font-size:1.4rem; }
  `,
})
export class ProfileView extends MemberView implements OnInit {
  readonly profile = this.api.profile;
  readonly photo = signal('');
  readonly credential = signal<(Credential & { qr: string }) | null>(null);
  readonly verified = signal<Credential | null>(null);
  readonly github = signal<GitHub | null>(null);
  readonly invitation = signal('');
  first = '';
  last = '';
  birth = '';
  programs: Program[] = [];
  workedOn = this.localDay(new Date());
  workedHours = 1;
  workNotes = '';
  lookup = '';
  capacity = 1;
  private request = newRequest();

  ngOnInit() {
    const user = this.profile();
    if (!user) return;
    this.first = user.nombre; this.last = user.apellidos;
    void this.run(async () => {
      const data = await this.api.rpc<Personal>('xae_my_personal_details');
      this.birth = data.birth_date || '';
      this.programs = data.programs.map(item => ({ name: item.name, semester: item.semester }));
      if (data.photo) this.photo.set(await this.api.signed('member-portraits', `${user.auth_id}/avatar`));
    });
  }

  save() {
    void this.run(async () => {
      const user = this.profile()!;
      if (!this.first.trim() || !this.last.trim() ||
          this.programs.some(p => !p.name.trim() || !Number.isInteger(p.semester) || p.semester < 1 || p.semester > 20)) {
        throw new Error('Revisa el nombre, las carreras y los semestres.');
      }
      await this.api.rpc('xae_update_own_profile', { p_profile: user.id, p_name: this.first.trim(), p_last_name: this.last.trim() });
      await this.api.rpc('xae_save_personal_details', { p_birth_date: this.birth || null, p_programs: this.programs });
      await this.api.refreshProfile();
      this.notice.set('Perfil actualizado.');
    });
  }

  upload(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    void this.run(async () => {
      if (file.size > 3 * 1024 * 1024 || !['image/jpeg', 'image/png'].includes(file.type)) throw new Error('Selecciona JPG o PNG de hasta 3 MB.');
      const path = `${this.profile()!.auth_id}/avatar`;
      await this.api.upload('member-portraits', path, file, true);
      this.photo.set(await this.api.signed('member-portraits', path));
    });
  }

  credentialQr() {
    if (this.credential()) { this.credential.set(null); return; }
    void this.run(async () => {
      const card = await this.api.rpc<Credential>('xae_issue_member_credential');
      this.credential.set({ ...card, qr: await QRCode.toDataURL(`XAE-MEMBER:${card.token}`, { width: 168 }) });
    });
  }
  verify() {
    void this.run(async () => {
      this.verified.set(null);
      const token = /^XAE-MEMBER:([a-f0-9-]{36})$/i.exec(this.lookup.trim())?.[1];
      if (!token) throw new Error('Código de credencial inválido.');
      const card = await this.api.rpc<Credential | null>('xae_verify_member_credential', { p_token: token });
      if (!card) throw new Error('La credencial venció o no es válida.');
      this.verified.set(card);
    });
  }
  hours() {
    void this.run(async () => {
      await this.api.rpc('xae_log_hours', {
        p_request_id: this.request, p_worked_on: this.workedOn, p_hours: this.workedHours, p_description: this.workNotes.trim(),
      });
      this.request = newRequest();
      this.workNotes = '';
      await this.api.refreshProfile();
      this.notice.set('Horas registradas.');
    });
  }
  githubAction(action: string) {
    void this.run(async () => {
      const data = await this.api.functions<GitHub>('github-integration', { action });
      this.github.set(data);
      if (!data.enabled) this.notice.set('La integración de GitHub no está disponible.');
      else if (action === 'poll' && !data.login) this.notice.set('La autorización de GitHub sigue pendiente.');
    });
  }
  invite() {
    void this.run(async () => {
      const result = await this.api.rpc<{ token: string }>('xae_issue_member_invite', { p_capacity: this.capacity });
      this.invitation.set(`https://xavierianaerospace.github.io/assets/invitar/index.html#${result.token}`);
    });
  }
  copyInvite() { void this.run(async () => { await navigator.clipboard.writeText(this.invitation()); this.notice.set('Enlace copiado.'); }); }
}
