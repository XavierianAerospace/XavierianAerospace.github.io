import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { User, Project, Task } from '../../core/models';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export class ProfileComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  isEditing: boolean = false;
  isLoading: boolean = true;
  
  // Datos adicionales del perfil
  userProjects: Project[] = [];
  userTasks: Task[] = [];
  
  // Estadísticas del usuario
  userStats = {
    projectsCount: 0,
    tasksCompleted: 0,
    tasksInProgress: 0,
    totalTasks: 0
  };
  
  // Formulario de edición
  editForm = {
    fullName: '',
    bio: '',
    expertise: ''
  };

  private destroy$ = new Subject<void>();

  constructor(
    private authService: AuthService,
    private apiService: ApiService
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
        if (user) {
          this.editForm = {
            fullName: user.profile?.fullName || '',
            bio: user.profile?.bio || '',
            expertise: user.profile?.expertise?.join(', ') || ''
          };
          this.loadUserData();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadUserData(): void {
    // Cargar proyectos y tareas del ApiService
    forkJoin({
      projects: this.apiService.getAllProjects(),
      tasks: this.apiService.getAllTasks()
    })
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: ({ projects, tasks }) => {
        // Mostrar proyectos activos como ejemplo
        this.userProjects = projects.filter((p: Project) => 
          p.status === 'active' || p.status === 'planning'
        ).slice(0, 3);
        
        // Tareas asignadas (para demo mostramos algunas)
        this.userTasks = tasks.slice(0, 5);
        
        // Calcular estadísticas
        this.userStats = {
          projectsCount: this.userProjects.length,
          tasksCompleted: tasks.filter((t: Task) => t.status === 'done').length,
          tasksInProgress: tasks.filter((t: Task) => t.status === 'in_progress').length,
          totalTasks: tasks.length
        };
        
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error cargando datos del usuario:', error);
        this.isLoading = false;
      }
    });
  }

  toggleEdit(): void {
    this.isEditing = !this.isEditing;
    if (!this.isEditing && this.currentUser) {
      // Reset form on cancel
      this.editForm = {
        fullName: this.currentUser.profile?.fullName || '',
        bio: this.currentUser.profile?.bio || '',
        expertise: this.currentUser.profile?.expertise?.join(', ') || ''
      };
    }
  }

  saveProfile(): void {
    this.isLoading = true;
    
    // Simular guardado (mock)
    setTimeout(() => {
      this.isLoading = false;
      this.isEditing = false;
    }, 1000);
  }

  getRoleLabel(role: string): string {
    const labels: Record<string, string> = {
      'admin': 'Administrador',
      'leader': 'Lider de Proyecto',
      'member': 'Miembro',
      'guest': 'Invitado'
    };
    return labels[role] || role;
  }

  getUserInitials(): string {
    if (!this.currentUser?.profile?.fullName) {
      return this.currentUser?.username?.charAt(0).toUpperCase() || '?';
    }
    const names = this.currentUser.profile.fullName.split(' ');
    return names.map(n => n.charAt(0)).join('').substring(0, 2).toUpperCase();
  }
}
