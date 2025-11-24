
export interface Task {
  id: string;
  title: string;
  description?: string;
  date: string; // ISO Date string
  time?: string;
  isCompleted: boolean;
  priority: 'high' | 'medium' | 'low';
  category: string;
  location?: string;
  durationMinutes?: number;
  startedAt?: string; // ISO String
}

export interface Habit {
  id: string;
  title: string;
  category: 'Morning' | 'Afternoon' | 'Evening' | 'Anytime'; // Added Category
  completedDates: string[]; // Array of ISO date strings YYYY-MM-DD
  reminderTime?: string; // HH:mm 24h format
}

export interface SleepRecord {
  date: string; // YYYY-MM-DD
  hours: number;
}

export interface ReflectionEntry {
  date: string; // YYYY-MM-DD
  dailyIntention: string;
  badHabit: string;
  badHabitReminder: boolean;
  screenTime: number; // minutes
  dietRating: number; // 1-10
  energyRating: number; // 1-10
  moneySpent: number;
  moneySaved: number;
  notes: string;
  isPrivate: boolean;
}

export interface FocusLog {
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  success: boolean;
  strikes: number;
}

export interface VisualizationLog {
  id: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
}

export interface InsightData {
  date: string;
  completed: number;
  pending: number;
}

export enum ViewState {
  HOME = 'HOME',
  CALENDAR = 'CALENDAR',
  HABITS = 'HABITS',
  HEALTH = 'HEALTH', // Mapped to 'Wellness' in UI
  INSIGHTS = 'INSIGHTS',
  ADD = 'ADD',
  FOCUS = 'FOCUS',
  REFLECTION = 'REFLECTION',
  SETTINGS = 'SETTINGS'
}

export interface UserSettings {
  name: string;
  notificationsEnabled: boolean;
  locationEnabled: boolean;
}

// --- HEALTH TRACKING TYPES ---

export interface Medication {
  id: string;
  name: string;
  time: string;
  takenDates: string[]; // Array of ISO Date strings YYYY-MM-DD
}

export interface MedicationHistoryEntry {
  date: string; // YYYY-MM-DD
  totalScheduled: number;
  takenCount: number;
}

export interface VitalsLog {
  id: string;
  date: string; // ISO Date YYYY-MM-DD
  systolic?: number;
  diastolic?: number;
  heartRate?: number;
  weight?: number;
  bloodSugar?: number;
}

export interface MuscleLog {
  id: string;
  date: string; // YYYY-MM-DD
  muscle: string; // e.g., "Chest", "Back"
  sets: number;
}

export interface SymptomLog {
  id: string;
  symptom: string;
  severity: 'mild' | 'moderate' | 'severe'; // mapped to colors
  time: string;
  notes?: string;
}

export interface WorkoutLog {
  id: string;
  date: string; // YYYY-MM-DD
  type: string;
  duration: number; // minutes
  intensity: number; // 1-10
  calories?: number;
  tags?: string[];
}

// --- CALENDAR TYPES ---

export type CalendarProvider = 'local' | 'google' | 'apple' | 'notion';
export type CalendarViewType = 'day' | 'week' | 'month' | 'year';

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start: string; // ISO String
  end: string; // ISO String
  isAllDay: boolean;
  provider: CalendarProvider;
  location?: string;
  color?: string; // Hex code
  attendees?: string[];
}

export interface CalendarSyncStatus {
  google: 'connected' | 'disconnected' | 'error' | 'syncing';
  apple: 'connected' | 'disconnected' | 'error' | 'syncing';
  notion: 'connected' | 'disconnected' | 'error' | 'syncing';
  lastSyncedAt?: string;
}
