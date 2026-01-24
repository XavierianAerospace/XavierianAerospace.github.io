/**
 * AdminComponent - Panel de Administración
 * Panel para administradores del sistema.
 */

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss'
})
export class AdminComponent {
  // Stats simulados generados por IA
  stats = {
    totalUsers: 24,
    activeProjects: 5,
    pendingTasks: 12,
    printerQueue: 3
  };

  // Acciones rápidas
  quickActions = [
    { icon: '&#128100;', label: 'Gestionar Usuarios', route: '/admin/users' },
    { icon: '&#128188;', label: 'Gestionar Proyectos', route: '/admin/projects' },
    { icon: '&#9881;', label: 'Configuracion', route: '/admin/settings' },
    { icon: '&#128202;', label: 'Reportes', route: '/admin/reports' }
  ];

  // Actividad reciente
  recentActivity = [
    { type: 'user', message: 'Nuevo usuario registrado: Juan Garcia', time: 'Hace 2 horas' },
    { type: 'project', message: 'Proyecto CubeSat actualizado', time: 'Hace 5 horas' },
    { type: 'task', message: 'Tarea completada: Diseño estructural', time: 'Hace 1 dia' },
    { type: 'printer', message: 'Nueva reserva de impresora 3D', time: 'Hace 1 dia' }
  ];
}
