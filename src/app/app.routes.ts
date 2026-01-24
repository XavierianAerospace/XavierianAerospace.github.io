/**  Estructura de rutas:
  - Públicas: Home, Proyectos, Integrantes, Login, Register
  - Protegidas (requieren auth): Mis Tareas, Impresora 3D, Perfil
  - Admin: Panel de administración
 Uso de IA: Correccion en errores de rutas protegidas

 */

import { Routes } from '@angular/router';
import { authGuard, guestGuard, adminGuard } from './core/guards/auth.guard';

export const routes: Routes = [


  // Login
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent),
    canActivate: [guestGuard],
    title: 'Iniciar Sesión | XAE'
  },

  // Registro
  {
    path: 'registro',
    loadComponent: () => import('./features/auth/register/register.component').then(m => m.RegisterComponent),
    canActivate: [guestGuard],
    title: 'Registro | XAE'
  },


  {
    path: '',
    loadComponent: () => import('./layout/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    children: [

      {
        path: '',
        loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent),
        title: 'Inicio | XAE - Xavierian Aerospace Engineering'
      },
      {
        path: 'proyectos',
        loadComponent: () => import('./features/projects/projects.component').then(m => m.ProjectsComponent),
        title: 'Proyectos | XAE'
      },
      {
        path: 'proyectos/:id',
        loadComponent: () => import('./features/projects/project-detail/project-detail.component').then(m => m.ProjectDetailComponent),
        title: 'Detalle de Proyecto | XAE'
      },
      {
        path: 'integrantes',
        loadComponent: () => import('./features/members/members.component').then(m => m.MembersComponent),
        title: 'Integrantes | XAE'
      },


      {
        path: 'mis-tareas',
        loadComponent: () => import('./features/tasks/tasks.component').then(m => m.TasksComponent),
        canActivate: [authGuard],
        title: 'Mis Tareas | XAE'
      },
      {
        path: 'impresora3d',
        loadComponent: () => import('./features/printer/printer.component').then(m => m.PrinterComponent),
        canActivate: [authGuard],
        title: 'Impresora 3D | XAE'
      },
      {
        path: 'actlab',
        loadComponent: () => import('./features/actlab/actlab.component').then(m => m.ActLabComponent),
        canActivate: [authGuard],
        title: 'Estado del Laboratorio | XAE'
      },
      {
        path: 'perfil',
        loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent),
        canActivate: [authGuard],
        title: 'Mi Perfil | XAE'
      },


      {
        path: 'admin',
        loadComponent: () => import('./features/admin/admin.component').then(m => m.AdminComponent),
        canActivate: [authGuard, adminGuard],
        title: 'Administración | XAE'
      },

      {
        path: 'acceso-denegado',
        loadComponent: () => import('./features/access-denied/access-denied.component').then(m => m.AccessDeniedComponent),
        title: 'Acceso Denegado | XAE'
      }
    ]
  },

  //Redireccion para paginas no encontradas
  {
    path: '**',
    redirectTo: ''
  }
];
