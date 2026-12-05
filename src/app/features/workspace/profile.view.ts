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
  templateUrl: './profile.view.html',
  styleUrl: '../profile/profile.component.scss',
  styles: `
    .user-info { min-inline-size: 0; overflow-wrap: anywhere; }
    .avatar-section { position: relative; }
    .coin { position: absolute; top: 0; right: 0; cursor: pointer; border: 0; background: transparent; padding: 4px; }
    .coin img { animation: spin 5s linear infinite; }
    .user-name { padding-inline-end: 54px; }
    .credential-panel { margin-block-end: 1.5rem; }
    .profile-form { margin-top: 1.5rem; }
    .account-section .portal-card + .portal-card { margin-top: .75rem; }
    .profile-card .stats-row { grid-template-columns: repeat(3,minmax(0,1fr)); }
    @keyframes spin { to { transform:rotateY(360deg); } }
    @media(prefers-reduced-motion:reduce) { .coin img { animation:none; } }
    @media(max-width:640px) {
      .profile-card .stats-row { gap: .5rem; }
      .mini-stat { padding: .5rem .25rem; overflow-wrap: anywhere; }
      .mini-stat .mini-stat-label { font-size: .75rem; }
      .user-name { padding-inline-end: 0; }
    }
  `,
})
export class ProfileView extends MemberView implements OnInit {
  readonly profile = this.api.profile;
  readonly photo = signal('');
  readonly personal = signal<Personal | null>(null);
  readonly editing = signal(false);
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
      this.personal.set(data);
      if (data.photo) this.photo.set(await this.api.signed('member-portraits', `${user.auth_id}/avatar`));
    });
  }

  editProfile() {
    const user = this.profile();
    const details = this.personal();
    if (!user || !details) return;
    this.first = user.nombre;
    this.last = user.apellidos;
    this.birth = details.birth_date ?? '';
    this.programs = details.programs.map(({ name, semester }) => ({ name, semester }));
    this.editing.set(true);
  }

  save() {
    void this.run(async () => {
      const user = this.profile()!;
      if (!this.first.trim() || !this.last.trim() ||
          this.programs.some(p => !p.name.trim() || !Number.isInteger(p.semester) || p.semester < 1 || p.semester > 20)) {
        throw new Error('Revisa el nombre, las carreras y los semestres.');
      }
      await this.api.rpc('xae_update_own_profile', { p_profile: user.id, p_name: this.first.trim(), p_last_name: this.last.trim() });
      const details = await this.api.rpc<Personal>('xae_save_personal_details', { p_birth_date: this.birth || null, p_programs: this.programs });
      await this.api.refreshProfile();
      this.personal.set(details);
      this.editing.set(false);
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
