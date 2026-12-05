import { Injectable, signal } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';

const backend = location.hostname === 'xavierianaerospace.github.io'
  ? 'https://xavierianaerospace.vercel.app/api'
  : '/api';

interface PublicConfig { url: string; key: string }

export interface Profile {
  id: number;
  auth_id: string;
  nombre: string;
  apellidos: string;
  email: string;
  rango: string;
  role: string;
  member_number?: number;
  fechaUnion?: string;
  tareasCompletadas?: number;
  tareasCreadas?: number;
  horasTrabajadas?: number;
  subsistemas?: string[];
  liderSubsistema?: string;
  executive_overview?: boolean;
  can_issue_member_invites?: boolean;
  can_manage_inventory_photos?: boolean;
  document_form_scope?: number;
}

export function messageOf(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return 'No se pudo completar la operación. Inténtalo de nuevo.';
}

export const newRequest = () => crypto.randomUUID();
export const localDay = (date = new Date()) =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

@Injectable({ providedIn: 'root' })
export class PortalApi {
  readonly profile = signal<Profile | null>(null);
  private clientPromise?: Promise<SupabaseClient>;
  private ready?: Promise<Profile | null>;

  private client() {
    return this.clientPromise ??= Promise.all([this.config(), import('@supabase/supabase-js')]).then(([{ url, key }, { createClient }]) => {
      const client = createClient(url, key, {
        auth: { storage: sessionStorage, storageKey: 'xae-portal-session', detectSessionInUrl: false },
      });
      client.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') this.profile.set(null);
      });
      return client;
    }).catch(error => {
      this.clientPromise = undefined;
      throw error;
    });
  }

  private async config(): Promise<PublicConfig> {
    const response = await fetch(`${backend}/config`, { cache: 'no-store' });
    if (!response.ok) throw new Error('El portal no pudo cargar la conexión con Supabase.');
    const config: PublicConfig = await response.json();
    if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.url) || !config.key?.startsWith('sb_publishable_')) {
      throw new Error('La configuración pública del portal es inválida.');
    }
    return config;
  }

  initialize() {
    return this.ready ??= this.restore().catch(error => {
      this.ready = undefined;
      throw error;
    });
  }

  private async restore() {
    if (!sessionStorage.getItem('xae-portal-session')) return null;
    const client = await this.client();
    const { data, error } = await client.auth.getSession();
    if (error) {
      await this.signOut();
      return null;
    }
    if (!data.session) return null;
    const profile = await this.refreshProfile();
    if (!profile) await this.signOut();
    return profile;
  }

  async signIn(email: string, password: string) {
    const client = await this.client();
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error('Revisa el correo y la contraseña.');
    try {
      const profile = await this.refreshProfile();
      if (!profile) throw new Error('Esta cuenta aún no tiene un perfil de XAE.');
      this.ready = Promise.resolve(profile);
      return profile;
    } catch (error) {
      await this.signOut();
      throw error;
    }
  }

  async refreshProfile() {
    const profile = await this.rpc<Profile | null>('xae_my_operational_profile');
    this.profile.set(profile);
    return profile;
  }

  async signOut() {
    this.profile.set(null);
    this.ready = Promise.resolve(null);
    try {
      await (await this.client()).auth.signOut({ scope: 'local' });
    } finally {
      sessionStorage.removeItem('xae-portal-session');
      this.clientPromise = undefined;
    }
  }

  async rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    const result = await (await this.client()).rpc(name, args);
    if (result.error) throw result.error;
    return result.data as T;
  }

  async list<T>(name: string, args: Record<string, unknown> = {}, order?: string): Promise<T[]> {
    const client = await this.client();
    const output: T[] = [];
    const size = 200;
    for (let start = 0; ; start += size) {
      const query = client.rpc(name, args);
      if (order) query.order(order);
      const result = await query.range(start, start + size - 1);
      if (result.error) throw result.error;
      const page = result.data as T[];
      output.push(...page);
      if (page.length < size) return output;
    }
  }

  async functions<T>(name: string, body: object | Blob, headers: Record<string, string> = {}): Promise<T> {
    if (name !== 'member-invitations') {
      const { data } = await (await this.client()).auth.getSession();
      if (!data.session) throw new Error('Inicia sesión para continuar.');
      headers['Authorization'] = `Bearer ${data.session.access_token}`;
    }
    const response = await fetch(`${backend}/supabase?function=${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { 'Content-Type': body instanceof Blob ? body.type : 'application/json', ...headers },
      body: body instanceof Blob ? body : JSON.stringify(body),
      cache: 'no-store',
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.error || 'El servicio no está disponible. Inténtalo de nuevo.');
    return result as T;
  }

  async recovery(email: string) {
    const { error } = await (await this.client()).auth.resetPasswordForEmail(email);
    if (error && error.code !== 'user_not_found') throw error;
  }

  async setPassword(email: string, token: string, password: string, type: 'invite' | 'recovery') {
    if (new TextEncoder().encode(password).length > 72 || [...password].length < 12) {
      throw new Error('Usa al menos 12 caracteres y hasta 72 bytes.');
    }
    const [{ url, key }, { createClient }] = await Promise.all([this.config(), import('@supabase/supabase-js')]);
    const temp = createClient(url, key, { auth: {
      storageKey: 'xae-portal-verification', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
    } });
    try {
      const { error } = await temp.auth.verifyOtp({ email, token, type });
      if (error) throw new Error('El código es inválido o venció. Solicita uno nuevo.');
      const profile = await temp.rpc('xae_my_operational_profile');
      if (profile.error || !profile.data) throw new Error('La cuenta aún no tiene un perfil de XAE.');
      const result = await temp.auth.updateUser({ password });
      if (result.error) throw result.error;
    } finally {
      await temp.auth.signOut({ scope: 'local' }).catch(() => undefined);
    }
  }

  async upload(bucket: string, path: string, file: File, upsert = false) {
    const result = await (await this.client()).storage.from(bucket).upload(path, file, { upsert, contentType: file.type });
    if (result.error) throw result.error;
    return result.data.path;
  }

  async remove(bucket: string, paths: string[]) {
    if (paths.length) await (await this.client()).storage.from(bucket).remove(paths);
  }

  async download(bucket: string, path: string): Promise<Blob> {
    const result = await (await this.client()).storage.from(bucket).download(path);
    if (result.error) throw result.error;
    return result.data;
  }

  async signed(bucket: string, path: string) {
    const result = await (await this.client()).storage.from(bucket).createSignedUrl(path, 120);
    if (result.error) throw result.error;
    return result.data.signedUrl;
  }

  async forms<T>(): Promise<T[]> {
    const result = await (await this.client()).from('forms')
      .select('id,key,title,description,icon,activo,orden,authoring_scope_id').order('orden').order('id');
    if (result.error) throw result.error;
    return result.data as T[];
  }

  async addFormField(data: Record<string, unknown>) {
    const { error } = await (await this.client()).from('form_fields').insert(data);
    if (error) throw error;
  }

  async updateFormField(form: number, field: number, data: Record<string, unknown>) {
    const result = await (await this.client()).from('form_fields').update(data)
      .eq('id', field).eq('form_id', form).select('id').single();
    if (result.error) throw result.error;
  }

  async formPeriods<T>(form: string): Promise<T[]> {
    const result = await (await this.client()).from('form_periods').select('section_key,display_name,instructions,required_files,frecuencia')
      .eq('form_type', form).order('display_order').order('section_key');
    if (result.error) throw result.error;
    return result.data as T[];
  }
}
