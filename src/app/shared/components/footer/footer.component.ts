import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

import { NgIconComponent, provideIcons } from '@ng-icons/core';
import { bootstrapGithub, bootstrapLinkedin, bootstrapInstagram } from '@ng-icons/bootstrap-icons';


@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, NgIconComponent],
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
  currentYear = new Date().getFullYear();

  quickLinks = [
    { label: 'Inicio', url: '/' },
    { label: 'Portal', url: '/portal' }
  ];

  socialLinks = [
    { name: 'GitHub', icon: 'bootstrapGithub', url: 'https://github.com/XavierianAerospace' },
    { name: 'LinkedIn', icon: 'bootstrapLinkedin', url: 'https://www.linkedin.com/company/xaecolombia' },
    { name: 'Instagram', icon: 'bootstrapInstagram', url: 'https://www.instagram.com/xae_javeriana/' },
  ];
}
