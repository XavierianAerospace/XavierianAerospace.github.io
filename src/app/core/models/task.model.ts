// Estados de una tarea
export type TaskStatus =
  | 'todo'
  | 'in_progress'
  | 'review'
  | 'blocked'
  | 'done'
  | 'cancelled';

// Niveles de prioridad
export type TaskPriority =
  | 'critical'
  | 'high'
  | 'medium'
  | 'low';

// Etiqueta para categorizar tareas (generado por IA)
export interface TaskLabel {
  id: number;
  name: string;
  color: string;
}

// Modelo principal de Tarea
export interface Task {
  id: number;
  projectId: number;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;

  // Asignación
  assigneeId?: number;
  reporterId: number;

  // Estimación y seguimiento
  estimatedHours?: number;
  actualHours?: number;

  // Fechas
  dueDate?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;


  labels?: TaskLabel[];

  order: number;
}
