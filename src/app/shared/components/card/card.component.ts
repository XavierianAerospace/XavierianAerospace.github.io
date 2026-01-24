import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './card.component.html',
  styleUrl: './card.component.scss'
})
export class CardComponent {
  @Input() title: string = '';
  @Input() subtitle: string = '';
  @Input() description: string = '';
  @Input() imageUrl: string = '';
  @Input() tags: string[] = [];
  @Input() status: 'active' | 'completed' | 'pending' | 'inactive' = 'active';
  @Input() clickable: boolean = true;

  // Método para obtener la clase CSS según el status
  getStatusClass(): string {
    return `status-${this.status}`;
  }
}
