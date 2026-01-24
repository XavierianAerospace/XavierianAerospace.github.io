

import { User } from './user.model';

//Estados posibles de un proyecto (generado por IA)
export type ProjectStatus =
  | 'proposal'    // Fase de propuesta
  | 'planning'    // En planificación
  | 'active'      // En ejecución
  | 'on_hold'     // En pausa
  | 'completed'   // Completado
  | 'cancelled';  // Cancelado

// Visibilidad del proyecto
export type ProjectVisibility = 'public' | 'private' | 'internal';

// Roles posibles de un miembro en un proyecto
export type ProjectMemberRole = 'owner' | 'leader' | 'developer' | 'designer' | 'tester' | 'observer';

// Miembro de un proyecto con su rol específico
export interface ProjectMember {
  projectId: number;
  userId: number;
  user?: User;
  role: ProjectMemberRole;
  joinedAt: string;
  isActive: boolean;
}

// Fase de un proyecto con el estado correspondiente
export interface ProjectPhase {
  id: number;
  projectId: number;
  name: string;
  description?: string;
  startDate: string;
  endDate?: string;
  status: 'pending' | 'in_progress' | 'completed';
  order: number;
}

//Milestone
export interface Milestone {
  id: number;
  projectId: number;
  name: string;
  description?: string;
  dueDate: string;
  completedAt?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
}

// Recurso asociado al proyecto
export interface ProjectResource {
  id: number;
  projectId: number;
  type: 'repository' | 'document' | 'link' | 'file' | 'design';
  name: string;
  url: string;
  description?: string;
  createdAt: string;
}


// Modelo de proyecto
export interface Project {
  id: number;
  name: string;
  description: string;
  status: ProjectStatus;
  visibility: ProjectVisibility;
  tags: string[];
  imageUrl?: string;
  repositoryUrl?: string;

  // Campos adicionales del servidor mock
  lead?: string;
  teamSize?: number;

  // Fechas
  startDate?: string;
  endDate?: string;
  createdAt: string;
  updatedAt: string;

  // Relaciones (opcionales, se cargan según necesidad)
  members?: ProjectMember[];
  phases?: ProjectPhase[];
  milestones?: Milestone[];
  resources?: ProjectResource[];

  // Estadísticas (calculadas por el servidor)
  stats?: {
    totalTasks: number;
    completedTasks: number;
    totalMembers: number;
    progress: number; // Porcentaje 0-100
  };
}