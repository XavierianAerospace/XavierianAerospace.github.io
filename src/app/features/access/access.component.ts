import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { messageOf, PortalApi } from '../../core/services/portal-api';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <main class="access">
      <a routerLink="/" aria-label="Inicio de XAE"><img src="assets/images/logo.svg" alt="XAE" width="64" height="64"></a>
      <h1>{{ title }}</h1>
      @if (error()) { <p class="portal-error" role="alert">{{ error() }}</p> }
      @if (notice()) { <p role="status">{{ notice() }}</p> }
      @if (mode !== 'invite' || validInvite()) {
        <form #f="ngForm" (ngSubmit)="submit()" class="portal-form">
          <label>Correo electrónico<input name="email" type="email" required email autocomplete="email" [(ngModel)]="email"></label>
          @if (mode === 'invite' && !confirming) {
            <label>Nombre<input name="first" required maxlength="100" autocomplete="given-name" [(ngModel)]="first"></label>
            <label>Apellidos<input name="last" required maxlength="100" autocomplete="family-name" [(ngModel)]="last"></label>
          }
          @if (confirming) {
            <label>Código recibido por correo<input name="code" required pattern="[0-9]{6,10}" inputmode="numeric" autocomplete="one-time-code" [(ngModel)]="code"></label>
          }
          @if (mode === 'login' || confirming) {
            <label>Contraseña<input name="password" type="password" required [attr.autocomplete]="confirming ? 'new-password' : 'current-password'" [(ngModel)]="password"></label>
          }
          @if (confirming) {
            <label>Confirmar contraseña<input name="confirmation" type="password" required autocomplete="new-password" [(ngModel)]="confirmation"></label>
          }
          <button type="submit" [disabled]="busy() || f.invalid">{{ busy() ? 'Procesando…' : submitLabel }}</button>
        </form>
        @if (mode === 'invite' || mode === 'recovery') {
          <button type="button" class="secondary" [disabled]="busy()" (click)="confirming = !confirming; notice.set(''); error.set('')">
            {{ confirming ? 'Solicitar otro código' : 'Ya tengo un código' }}
          </button>
        }
      } @else if (busy()) { <p role="status">Verificando invitación…</p> }
      <p class="access-links">
        @if (mode === 'login') { <a routerLink="/recuperar">Recuperar contraseña</a> }
        @else { <a routerLink="/login">Ir al inicio de sesión</a> }
      </p>
    </main>
  `,
  styles: `
    :host { min-height:100dvh; display:grid; place-items:center; padding:24px; }
    .access { width:min(100%, 440px); padding:clamp(20px,5vw,36px);
      background:var(--color-bg-secondary); border:1px solid var(--color-border); border-radius:12px; }
    h1 { margin-block:8px 20px; line-height:1.2; }
    .access-links { margin-top:18px; }
    .secondary { margin-top:14px; }
  `,
})
export class AccessComponent {
  private readonly api = inject(PortalApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly mode = this.route.snapshot.data['mode'] as 'login' | 'invite' | 'recovery';
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly validInvite = signal(false);
  private readonly token = this.route.snapshot.fragment ?? '';
  email = '';
  first = '';
  last = '';
  code = '';
  password = '';
  confirmation = '';
  confirming = false;

  constructor() {
    if (this.mode === 'invite') void this.checkInvitation();
    if (this.mode === 'login' && this.route.snapshot.queryParamMap.get('cuenta') === 'lista') {
      this.notice.set('Ya puedes iniciar sesión con tu contraseña.');
    }
  }

  get title() {
    return this.mode === 'login' ? 'Iniciar sesión' : this.mode === 'invite' ? 'Registro por invitación' : 'Recuperar contraseña';
  }

  get submitLabel() {
    if (this.mode === 'login') return 'Entrar';
    if (!this.confirming) return 'Enviar código';
    return this.mode === 'invite' ? 'Crear cuenta' : 'Guardar contraseña';
  }

  private async checkInvitation() {
    if (!/^[a-f0-9]{64}$/.test(this.token)) {
      this.error.set('Abre el enlace de invitación que te compartieron.');
      return;
    }
    await this.run(async () => {
      await this.api.functions('member-invitations', { action: 'status', token: this.token });
      this.validInvite.set(true);
    });
  }

  async submit() {
    await this.run(async () => {
      const email = this.email.trim().toLowerCase();
      if (this.mode === 'login') {
        await this.api.signIn(email, this.password);
        const next = this.route.snapshot.queryParamMap.get('volver');
        await this.router.navigateByUrl(next && /^\/(portal|proyectos|integrantes|perfil|mis-tareas|impresora3d|actlab|admin)(\/|\?|$)/.test(next)
          ? next : '/portal');
        return;
      }
      if (!this.confirming) {
        if (this.mode === 'invite') {
          await this.api.functions('member-invitations', {
            action: 'send_code', token: this.token, email, first_name: this.first.trim(), last_name: this.last.trim(),
          });
        } else {
          await this.api.recovery(email);
        }
        this.confirming = true;
        this.notice.set('Revisa tu correo e introduce el código.');
        return;
      }
      if (this.password !== this.confirmation) throw new Error('Las contraseñas no coinciden.');
      await this.api.setPassword(email, this.code.trim(), this.password, this.mode === 'invite' ? 'invite' : 'recovery');
      await this.router.navigate(['/login'], { queryParams: { cuenta: 'lista' }, replaceUrl: true });
    });
  }

  private async run(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try { await action(); }
    catch (error) { this.error.set(messageOf(error)); }
    finally { this.busy.set(false); }
  }
}
