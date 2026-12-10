import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Motion } from '../../../core/services/motion';

import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { bootstrapGithub, bootstrapLinkedin, bootstrapInstagram } from '@ng-icons/bootstrap-icons';


@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, NgIconComponent, RouterLink],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
  providers: [
    provideIcons({
      bootstrapGithub,
      bootstrapInstagram,
      bootstrapLinkedin
    })
  ]
})
export class FooterComponent {
  readonly motion = inject(Motion);
  currentYear = new Date().getFullYear();

  quickLinks = [
    { label: 'Inicio', url: '/' },
    { label: 'Proyectos', url: '/proyectos' },
    { label: 'Integrantes', url: '/integrantes' },
    { label: 'ActLab', url: '/actlab' },
  ];

  socialLinks = [
    { name: 'GitHub', icon: 'bootstrapGithub', url: 'https://github.com/XavierianAerospace' },
    { name: 'LinkedIn', icon: 'bootstrapLinkedin', url: 'https://www.linkedin.com/company/xaecolombia' },
    { name: 'Instagram', icon: 'bootstrapInstagram', url: 'https://www.instagram.com/xae_javeriana/' },
  ];
}
