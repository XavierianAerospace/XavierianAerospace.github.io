/**
 * Laboratory Models
 * Modelos para gestionar la información del laboratorio
 */

export interface ActiveMember {
  id: number;
  username: string;
  fullName: string;
  avatarUrl: string;
  role: string;
  checkInTime: string;
  currentProject?: string;
  status: 'active' | 'idle' | 'away';
}

export interface LaboratoryStatus {
  id: number;
  name: string;
  location: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  currentCapacity: number;
  maxCapacity: number;
  temperature?: number;
  humidity?: number;
  lastUpdated: string;
  activeMembers: ActiveMember[];
  equipment: EquipmentStatus[];
  announcements?: string;
}

export interface EquipmentStatus {
  id: number;
  name: string;
  status: 'available' | 'in-use' | 'maintenance' | 'offline';
  currentUser?: string;
  estimatedAvailableTime?: string;
}

export interface LaboratoryLog {
  id: number;
  userId: number;
  username: string;
  action: 'check-in' | 'check-out';
  timestamp: string;
  notes?: string;
}
