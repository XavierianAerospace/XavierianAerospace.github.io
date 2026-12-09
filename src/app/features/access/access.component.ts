import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { messageOf, PortalApi } from '../../core/services/portal-api';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './access.component.html',
  styleUrl: './access.component.scss',
  host: { '[class.invite-access]': "mode === 'invite'" },
})
export class AccessComponent {
  private readonly api = inject(PortalApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly mode = this.route.snapshot.data['mode'] as 'login' | 'invite' | 'recovery';
  readonly busy = signal(false);
  readonly reveal = signal(false);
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
        await this.router.navigateByUrl(next && /^\/(portal|qr|proyectos|integrantes|perfil|mis-tareas|inventario|impresora3d|actlab|admin|documentos|calendario|lanzamientos|notificaciones)(\/|\?|$)/.test(next)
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
