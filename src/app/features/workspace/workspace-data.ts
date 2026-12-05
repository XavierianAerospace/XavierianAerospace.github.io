import { inject, signal } from '@angular/core';
import { messageOf, PortalApi } from '../../core/services/portal-api';

export interface Member {
  id: number; nombre: string; apellidos: string; subsistemas?: string[]; role?: string;
  liderSubsistema?: string | null;
}
export interface Scope {
  id: number; parent_id?: number; kind: string; name: string;
  can_manage: boolean; can_create_task: boolean; child_kinds: string[];
  accepts_tasks: boolean; accepts_laboratory: boolean;
}
export interface Task {
  id: number; titulo: string; descripcion: string; fecha: string; estado: string; urgencia: string;
  task_kind: string; project_scope_id: number | null; project_path?: string; delegado?: string;
  delegated_by_name?: string; nombreCreador?: string; can_manage: boolean; can_complete: boolean;
  task_responsables?: { user_id: number; name: string }[];
}
export interface TaskReport {
  id: string; number: number; title: string; project_path: string; path: string; task_id: number;
  published_at?: string; code: string; revision: number; sections?: Record<string, string>;
  sha256?: string; can_edit?: boolean; github_status?: string; github_url?: string;
}
export interface Page<T> { items: T[]; more: boolean }
export const memberName = (member: Member) => `${member.nombre} ${member.apellidos}`.trim();
export const scopeKinds: Record<string, string> = {
  project: 'Proyecto', group: 'Grupo', subproject: 'Subproyecto', module: 'Módulo', submodule: 'Submódulo', team: 'Equipo', subteam: 'Subequipo',
};

export abstract class MemberView {
  protected readonly api = inject(PortalApi);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly localDay = (date: Date) => new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'America/Bogota',
  }).format(date);
  readonly memberName = memberName;

  protected async run(action: () => Promise<void>) {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.notice.set('');
    try { await action(); }
    catch (error) { this.error.set(messageOf(error)); }
    finally { this.loading.set(false); }
  }

  protected async scopes() { return this.api.list<Scope>('xae_scope_catalog', {}, 'id'); }

  protected async openFile(bucket: string, path: string) {
    const url = await this.api.signed(bucket, path);
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  }

  protected async downloadReport(report: TaskReport) {
    if (!report.path || !report.sha256 || !/^[a-f0-9]{64}$/.test(report.sha256)) {
      throw new Error('El informe no tiene un PDF publicado y verificable.');
    }
    const file = await this.api.download('task-reports', report.path);
    if (file.size > 10 * 1024 * 1024 || await file.slice(0, 5).text() !== '%PDF-') {
      throw new Error('El archivo no es un PDF válido.');
    }
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    const hex = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    if (hex !== report.sha256) throw new Error('El archivo no coincide con el informe publicado.');
    const url = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
