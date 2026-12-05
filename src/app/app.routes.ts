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
      { path: 'proyectos', redirectTo: 'portal/proyectos', pathMatch: 'full' },
      { path: 'proyectos/:id', redirectTo: 'portal/proyectos/:id' },
      { path: 'integrantes', redirectTo: 'portal/integrantes' },
      { path: 'mis-tareas', redirectTo: 'portal/tareas' },
      { path: 'impresora3d', redirectTo: 'portal/inventario' },
      { path: 'actlab', redirectTo: 'portal/laboratorio' },
      { path: 'perfil', redirectTo: 'portal/perfil' },
      { path: 'admin', redirectTo: 'portal/liderazgo' },
      { path: 'portal/:section', canActivate: [requireMember], loadComponent: workspace, title: 'Portal | XAE' },
      { path: 'portal/:section/:id', canActivate: [requireMember], loadComponent: workspace, title: 'Portal | XAE' },
    ],
  },
  { path: '**', redirectTo: '' },
];
