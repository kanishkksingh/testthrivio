import { 
  collection, doc, setDoc, getDoc, getDocs, 
  deleteDoc, updateDoc 
} from 'firebase/firestore';
import { db } from './firebase';
import { 
  Task, Habit, WorkoutLog, VitalsLog, Medication, 
  MuscleLog, FocusLog, VisualizationLog, ReflectionEntry,
  CalendarEvent
} from '../types';

// --- HELPER: Sanitize data for Firestore (removes undefined) ---
const cleanData = <T>(data: T): T => {
  return JSON.parse(JSON.stringify(data));
};

// --- 1. USER DOCUMENT (Profile, Settings, Fitness Plan) ---

export const getUserDocument = async (uid: string) => {
  const docRef = doc(db, 'users', uid);
  const snap = await getDoc(docRef);
  return snap.exists() ? snap.data() : null;
};

export const updateUserDocument = async (uid: string, data: any) => {
  const docRef = doc(db, 'users', uid);
  await setDoc(docRef, cleanData(data), { merge: true });
};

// Generic Helper for Sub-collections
const fetchSubCollection = async <T>(uid: string, collectionName: string): Promise<T[]> => {
  const colRef = collection(db, 'users', uid, collectionName);
  const snap = await getDocs(colRef);
  return snap.docs.map(doc => doc.data() as T);
};

// --- 2. TASKS ---
export const fetchTasks = (uid: string) => fetchSubCollection<Task>(uid, 'tasks');
export const saveTask = (uid: string, task: Task) => setDoc(doc(db, 'users', uid, 'tasks', task.id), cleanData(task));
export const deleteTask = (uid: string, taskId: string) => deleteDoc(doc(db, 'users', uid, 'tasks', taskId));

// --- 3. HABITS ---
export const fetchHabits = (uid: string) => fetchSubCollection<Habit>(uid, 'habits');
export const saveHabit = (uid: string, habit: Habit) => setDoc(doc(db, 'users', uid, 'habits', habit.id), cleanData(habit));
export const deleteHabit = (uid: string, habitId: string) => deleteDoc(doc(db, 'users', uid, 'habits', habitId));

// --- 4. DAILY METRICS (Water & Sleep) ---
export const fetchDailyMetrics = async (uid: string) => {
  const colRef = collection(db, 'users', uid, 'dailyMetrics');
  const snap = await getDocs(colRef);
  // Return array of { date, waterIntake, sleepHours }
  return snap.docs.map(doc => ({ date: doc.id, ...doc.data() }));
};

export const updateDailyMetric = (uid: string, date: string, data: { waterIntake?: number, sleepHours?: number }) => {
  return setDoc(doc(db, 'users', uid, 'dailyMetrics', date), cleanData(data), { merge: true });
};

// --- 5. REFLECTIONS ---
export const fetchReflections = (uid: string) => fetchSubCollection<ReflectionEntry>(uid, 'reflections');
export const saveReflection = (uid: string, entry: ReflectionEntry) => setDoc(doc(db, 'users', uid, 'reflections', entry.date), cleanData(entry));

// --- 6. MEDICATIONS ---
export const fetchMedications = (uid: string) => fetchSubCollection<Medication>(uid, 'medications');
export const saveMedication = (uid: string, med: Medication) => setDoc(doc(db, 'users', uid, 'medications', med.id), cleanData(med));
export const deleteMedication = (uid: string, medId: string) => deleteDoc(doc(db, 'users', uid, 'medications', medId));

// --- 7. LOGS (Sub-collections) ---

// Workout Logs
export const fetchWorkoutLogs = (uid: string) => fetchSubCollection<WorkoutLog>(uid, 'workoutLogs');
export const saveWorkoutLog = (uid: string, log: WorkoutLog) => setDoc(doc(db, 'users', uid, 'workoutLogs', log.id), cleanData(log));

// Vitals Logs
export const fetchVitalsLogs = (uid: string) => fetchSubCollection<VitalsLog>(uid, 'vitalsLogs');
export const saveVitalsLog = (uid: string, log: VitalsLog) => setDoc(doc(db, 'users', uid, 'vitalsLogs', log.id), cleanData(log));

// Muscle Logs
export const fetchMuscleLogs = (uid: string) => fetchSubCollection<MuscleLog>(uid, 'muscleLogs');
export const saveMuscleLog = (uid: string, log: MuscleLog) => setDoc(doc(db, 'users', uid, 'muscleLogs', log.id), cleanData(log));

// Focus Logs
export const fetchFocusLogs = (uid: string) => fetchSubCollection<FocusLog>(uid, 'focusLogs');
export const saveFocusLog = (uid: string, log: FocusLog) => {
  // Generate ID if not present or purely date-based
  const id = `${log.date}_${Date.now()}`; 
  return setDoc(doc(db, 'users', uid, 'focusLogs', id), cleanData(log));
};

// Visualization Logs
export const fetchVisualizationLogs = (uid: string) => fetchSubCollection<VisualizationLog>(uid, 'visualizationLogs');
export const saveVisualizationLog = (uid: string, log: VisualizationLog) => setDoc(doc(db, 'users', uid, 'visualizationLogs', log.id), cleanData(log));

// --- 8. CALENDAR EVENTS ---
export const fetchCalendarEvents = (uid: string) => fetchSubCollection<CalendarEvent>(uid, 'calendarEvents');
export const saveCalendarEvent = (uid: string, event: CalendarEvent) => setDoc(doc(db, 'users', uid, 'calendarEvents', event.id), cleanData(event));
export const deleteCalendarEvent = (uid: string, eventId: string) => deleteDoc(doc(db, 'users', uid, 'calendarEvents', eventId));
