import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { PortalApi } from './core/services/portal-api';

const requireMember: CanActivateFn = async (_route, state) => {
  const api = inject(PortalApi);
  const router = inject(Router);
  await api.initialize().catch(() => null);
  return api.profile() ? true : router.createUrlTree(['/login'], { queryParams: { volver: state.url } });
};
const access = () => import('./features/access/access.component').then(m => m.AccessComponent);
const workspace = () => import('./features/workspace/workspace.component').then(m => m.WorkspaceComponent);
const memberPage = (path: string, section: string, title: string) => ({
  path, canActivate: [requireMember], loadComponent: workspace, data: { section }, title: title + ' | XAE',
});

export const routes: Routes = [
  { path: 'login', loadComponent: access, data: { mode: 'login' }, title: 'Iniciar sesión | XAE' },
  { path: 'registro', loadComponent: access, data: { mode: 'invite' }, title: 'Invitación | XAE' },
  { path: 'recuperar', loadComponent: access, data: { mode: 'recovery' }, title: 'Recuperar contraseña | XAE' },
  {
    path: '',
    loadComponent: () => import('./layout/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    children: [
      { path: '', loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent), title: 'Inicio | XAE' },
      { path: 'portal', canActivate: [requireMember], loadComponent: workspace, title: 'Portal | XAE' },
      { path: 'proyectos', loadComponent: workspace, data: { section: 'proyectos' }, title: 'Proyectos | XAE' },
      { path: 'integrantes', loadComponent: workspace, data: { section: 'integrantes' }, title: 'Integrantes | XAE' },
      memberPage('proyectos/:id', 'proyectos', 'Proyecto'),
      { path: 'qr', canActivate: [requireMember], loadComponent: () => import('./features/workspace/qr.view').then(m => m.QrView), title: 'Escanear QR | XAE' },
      { path: 'qr/:code', canActivate: [requireMember], loadComponent: () => import('./features/workspace/qr.view').then(m => m.QrView), title: 'Ficha QR | XAE' },
      memberPage('mis-tareas', 'tareas', 'Mis tareas'),
      memberPage('inventario', 'inventario', 'Inventario'),
      { path: 'impresora3d', redirectTo: 'inventario' },
      memberPage('actlab', 'laboratorio', 'ActLab'),
      memberPage('perfil', 'perfil', 'Perfil'),
      memberPage('admin', 'liderazgo', 'Entregas'),
      memberPage('documentos', 'documentos', 'Documentos'),
      memberPage('documentos/:id', 'documentos', 'Documentos del proyecto'),
      memberPage('calendario', 'calendario', 'Calendario'),
      memberPage('lanzamientos', 'lanzamientos', 'Lanzamientos'),
      memberPage('notificaciones', 'notificaciones', 'Notificaciones'),
      { path: 'portal/:section', canActivate: [requireMember], loadComponent: workspace, title: 'Portal | XAE' },
      { path: 'portal/:section/:id', canActivate: [requireMember], loadComponent: workspace, title: 'Portal | XAE' },
    ],
  },
  { path: '**', redirectTo: '' },
];
