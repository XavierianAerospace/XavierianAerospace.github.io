// Estados posibles de un usuario en el sistema
export type UserStatus = 'active' | 'inactive' | 'pending' | 'suspended';

// Roles del sistema
export type UserRole = 'admin' | 'leader' | 'member' | 'collaborator' | 'guest';

// Preferencias del usuario para notificaciones y UI
export interface UserPreferences {
  theme: 'dark' | 'light' | 'system';
  language: string;
  notifications: {
    email: boolean;
    push: boolean;
    projectUpdates: boolean;
    taskAssignments: boolean;
  };
  timezone: string;
}

// Perfil detallado del usuario (completado con IA)
export interface UserProfile {
  userId: number;
  fullName: string;
  avatarUrl?: string;
  bio?: string;
  preferences: UserPreferences;
  expertise: string[];
  socialLinks?: {
    linkedin?: string;
    github?: string;
    twitter?: string;
    website?: string;
  };
}

// Model del usuario
export interface User {
  id: number;
  email: string;
  username: string;
  mfaEnabled: boolean;
  status: UserStatus;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  profile?: UserProfile;
}



// DTO para la solicitud de login
export interface LoginRequest {
  email: string;
  password: string;
  rememberMe?: boolean;
}

// DTO para la respuesta de login
export interface LoginResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// DTO para registro de usuario
export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  fullName: string;
}

// Model del miembro
export interface Member {
  id: number;
  username: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  bio?: string;
  role: UserRole;
  status: UserStatus;
  expertise: string[];
  projects: string[];
  joinedAt: string;
  socialLinks?: {
    linkedin?: string;
    github?: string;
    twitter?: string;
  };
}
