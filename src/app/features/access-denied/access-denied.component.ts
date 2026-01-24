/**
 * AccessDeniedComponent - Página de Acceso Denegado
  Muestra cuando el usuario no tiene permisos para acceder a una ruta.

 */

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './access-denied.component.html',
  styleUrl: './access-denied.component.scss'
})
export class AccessDeniedComponent {
  errorCode = '403';
  errorMessage = 'ACCESO DENEGADO';
  errorDescription = 'No tienes permisos para acceder a esta seccion. Contacta con un administrador si crees que esto es un error.';
}
