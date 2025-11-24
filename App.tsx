
import React, { useState, useEffect, useRef } from 'react';
import { 
  Layout, Activity, Target, Settings, 
  Home, Plus, Check, Trash2, Moon, Droplets, 
  TrendingUp, Smile, Play, Pause, RotateCcw,
  BookOpen, HeartPulse, FileText, Coffee,
  Sun, Mic, Pill, Dumbbell, X, LayoutGrid,
  Repeat, Download,
  AlertTriangle
} from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './services/firebase';
import * as FirestoreService from './services/firestoreService';
import { 
  Task, Habit, ReflectionEntry, 
  FocusLog, ViewState, VisualizationLog,
  WorkoutLog, VitalsLog, Medication, MuscleLog
} from './types';

// Pages
import { LoginPage } from './components/LoginPage';
import { HealthFitnessPage } from './components/HealthFitnessPage';
import { FocusPage } from './components/FocusPage';
import { InsightsPage } from './components/InsightsPage';
import { SettingsPage } from './components/SettingsPage';
import { ReflectionPage } from './components/ReflectionPage';
import { HabitsPage } from './components/HabitsPage';
import { TaskCard } from './components/TaskCard';
import { InstantTask } from './components/InstantTask';
import { parseNaturalLanguageTask, getMotivation } from './services/geminiService';

// --- HELPERS ---
const toLocalDateString = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
};

// --- TYPES ---
interface ToastMessage {
  id: string;
  message: string;
  action?: string;
  onAction?: () => void;
}

// --- SUBCOMPONENTS ---

const SleepModal = ({ isOpen, onClose, date, currentHours, onSave }: any) => {
  const [hours, setHours] = useState(currentHours);
  
  useEffect(() => {
    setHours(currentHours);
  }, [currentHours, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
       <div className="bg-[#1E1E1E] p-6 rounded-[24px] border border-[#333] w-full max-w-sm shadow-2xl transform transition-all scale-100">
          <div className="text-center mb-6">
             <h3 className="text-white font-display font-bold text-xl mb-1">Log Sleep</h3>
             <p className="text-[#888] text-sm font-num">{date}</p>
          </div>
          
          <div className="flex items-center justify-center gap-4 mb-8">
             <button 
               onClick={() => setHours(Math.max(0, hours - 0.5))} 
               className="w-12 h-12 rounded-full bg-[#222] border border-[#333] text-white flex items-center justify-center hover:bg-[#333] transition-colors font-num text-xl"
             >
               -
             </button>
             <div className="flex flex-col items-center w-24">
                <span className="text-5xl font-num font-bold text-white tracking-tighter">{hours}</span>
                <span className="text-[10px] text-[#666] uppercase font-bold tracking-widest mt-1 font-body">HOURS</span>
             </div>
             <button 
               onClick={() => setHours(hours + 0.5)} 
               className="w-12 h-12 rounded-full bg-[#222] border border-[#333] text-white flex items-center justify-center hover:bg-[#333] transition-colors font-num text-xl"
             >
               +
             </button>
          </div>
          
          <div className="flex gap-3">
             <button onClick={onClose} className="flex-1 py-4 rounded-xl font-bold font-display text-[#666] hover:bg-[#222] transition-colors">Cancel</button>
             <button onClick={() => onSave(hours)} className="flex-1 py-4 rounded-xl font-bold font-display bg-white text-black hover:bg-gray-200 transition-colors">Save Log</button>
          </div>
       </div>
    </div>
  );
};

const ConfirmationModal = ({ isOpen, onClose, onConfirm, title, message }: any) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
       <div className="bg-[#1E1E1E] p-6 rounded-[24px] border border-[#333] w-full max-w-sm shadow-2xl transform transition-all scale-100">
          <h3 className="text-white font-display font-bold text-xl mb-2">{title}</h3>
          <p className="text-[#888] text-sm font-body mb-6 leading-relaxed">{message}</p>
          <div className="flex gap-3">
             <button onClick={onClose} className="flex-1 py-3 rounded-xl font-bold font-body text-[#ccc] hover:bg-[#222] transition-colors border border-transparent">Cancel</button>
             <button onClick={onConfirm} className="flex-1 py-3 rounded-xl font-bold font-body bg-white text-black hover:bg-gray-200 transition-colors">Confirm</button>
          </div>
       </div>
    </div>
  );
};

// --- APP COMPONENT ---

export const App = () => {
  const [user, setUser] = useState<User | null>(null);
  const [userDoc, setUserDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewState>(ViewState.HOME);
  
  // Deep Link State
  const [highlightHabitId, setHighlightHabitId] = useState<string | null>(null);

  // Data States
  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [sleepRecords, setSleepRecords] = useState<Record<string, number>>({});
  const [waterLogs, setWaterLogs] = useState<Record<string, number>>({});
  
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [vitalsLogs, setVitalsLogs] = useState<VitalsLog[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [muscleLogs, setMuscleLogs] = useState<MuscleLog[]>([]);
  const [focusLogs, setFocusLogs] = useState<FocusLog[]>([]);
  const [visualizationLogs, setVisualizationLogs] = useState<VisualizationLog[]>([]);
  const [reflections, setReflections] = useState<Record<string, ReflectionEntry>>({});

  // UI States
  const [newTaskInput, setNewTaskInput] = useState('');
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [sleepModalOpen, setSleepModalOpen] = useState(false);
  const [region, setRegion] = useState<'USA' | 'India'>('USA');
  const [motivation, setMotivation] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Pulse Check Visibility State
  const [hiddenPulseChecks, setHiddenPulseChecks] = useState<string[]>([]);
  const [pulseCheckToRemove, setPulseCheckToRemove] = useState<string | null>(null);

  // --- AUTH & INIT ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Load All Data from Firestore
        try {
          const [
             fetchedTasks, fetchedHabits, fetchedWorkouts, 
             fetchedVitals, fetchedMeds, fetchedMuscles,
             fetchedVis, fetchedDailyMetrics, fetchedReflections, fetchedUserDoc,
             fetchedFocus
          ] = await Promise.all([
             FirestoreService.fetchTasks(currentUser.uid),
             FirestoreService.fetchHabits(currentUser.uid),
             FirestoreService.fetchWorkoutLogs(currentUser.uid),
             FirestoreService.fetchVitalsLogs(currentUser.uid),
             FirestoreService.fetchMedications(currentUser.uid),
             FirestoreService.fetchMuscleLogs(currentUser.uid),
             FirestoreService.fetchVisualizationLogs(currentUser.uid),
             FirestoreService.fetchDailyMetrics(currentUser.uid),
             FirestoreService.fetchReflections(currentUser.uid),
             FirestoreService.getUserDocument(currentUser.uid),
             FirestoreService.fetchFocusLogs(currentUser.uid)
          ]);

          setTasks(fetchedTasks);
          setHabits(fetchedHabits);
          setWorkoutLogs(fetchedWorkouts);
          setVitalsLogs(fetchedVitals);
          setMedications(fetchedMeds);
          setMuscleLogs(fetchedMuscles);
          setVisualizationLogs(fetchedVis);
          setFocusLogs(fetchedFocus);
          setUserDoc(fetchedUserDoc || {});

          // Map Daily Metrics to Sleep/Water Records
          const sleepMap: Record<string, number> = {};
          const waterMap: Record<string, number> = {};
          fetchedDailyMetrics.forEach((m: any) => {
             if (m.sleepHours !== undefined) sleepMap[m.date] = m.sleepHours;
             if (m.waterIntake !== undefined) waterMap[m.date] = m.waterIntake;
          });
          setSleepRecords(sleepMap);
          setWaterLogs(waterMap);

          // Map Reflections
          const refMap: Record<string, ReflectionEntry> = {};
          fetchedReflections.forEach(r => { refMap[r.date] = r; });
          setReflections(refMap);

          if (fetchedUserDoc?.region) setRegion(fetchedUserDoc.region);

          // Load Hidden Pulse Checks from LocalStorage (reset daily)
          const today = new Date().toISOString().split('T')[0];
          const storageKey = `thrivio_hidden_pulse_${currentUser.uid}`;
          const storedHidden = localStorage.getItem(storageKey);
          if (storedHidden) {
             const parsed = JSON.parse(storedHidden);
             if (parsed.date === today) {
                setHiddenPulseChecks(parsed.items);
             } else {
                localStorage.removeItem(storageKey); // Reset for new day
             }
          }
        } catch (error) {
           console.error("Failed to load user data:", error);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- DEEP LINK HANDLER ---
  useEffect(() => {
     // Parse URL for ?view=HABITS&habitId=xyz
     const params = new URLSearchParams(window.location.search);
     const targetView = params.get('view');
     const targetHabitId = params.get('habitId');

     if (targetView === 'HABITS') {
        setView(ViewState.HABITS);
        if (targetHabitId) {
           setHighlightHabitId(targetHabitId);
           // Clear params after consuming to keep URL clean (optional, nice UX)
           window.history.replaceState({}, '', window.location.pathname);
        }
     }
  }, []);

  // --- MOTIVATION REFRESH ---
  useEffect(() => {
     if(user) {
        const pending = tasks.filter(t => !t.isCompleted).length;
        getMotivation(pending).then(setMotivation);
     }
  }, [tasks.length, user]);

  // --- TOAST HANDLER ---
  const showToast = (message: string, action?: string, onAction?: () => void) => {
    const id = Date.now().toString();
    setToast({ id, message, action, onAction });
    setTimeout(() => {
       setToast(prev => prev?.id === id ? null : prev);
    }, 6000); // 6s window as requested
  };

  // --- HANDLERS (OPTIMISTIC UI + FIRESTORE SYNC) ---

  const handleAddTask = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTaskInput.trim() || !user) return;
    
    const input = newTaskInput;
    
    // Instant Timer Detection Regex: "25m", "10 min", "1 hour"
    const durationMatch = input.match(/\b(\d+)\s*(?:m|min|mins|minutes|h|hour|hours)\b/i);
    let detectedDuration = 0;
    let cleanTitle = input;
    
    if (durationMatch) {
       const val = parseInt(durationMatch[1]);
       const unit = durationMatch[0].toLowerCase();
       if (unit.includes('h')) {
          detectedDuration = val * 60;
       } else {
          detectedDuration = val;
       }
       // Optimistically clean title for UI
       const possibleTitle = input.replace(durationMatch[0], '').trim();
       if (possibleTitle) cleanTitle = possibleTitle;
    }
    
    // Optimistically Clear Input (UX)
    setNewTaskInput(''); 
    setIsAddingTask(true);

    const tempId = Date.now().toString();
    const todayStr = toLocalDateString(new Date());

    let newTask: Task = {
       id: tempId,
       title: cleanTitle,
       date: todayStr,
       priority: 'medium',
       category: 'General',
       isCompleted: false,
       durationMinutes: detectedDuration > 0 ? detectedDuration : undefined,
       startedAt: detectedDuration > 0 ? new Date().toISOString() : undefined
    };

    // 1. Optimistic Update (Instant)
    setTasks(prev => [...prev, newTask]);

    try {
      // 2. AI Parse (Refinement)
      const parsed = await parseNaturalLanguageTask(input);
      if (parsed) {
         // Merge AI results but preserve local instant timer if valid
         newTask = { 
            ...newTask, 
            ...parsed,
            // If AI found a duration, use it. Otherwise keep ours.
            durationMinutes: parsed.durationMinutes || newTask.durationMinutes,
            // Only update startedAt if AI found a duration we missed, or keep ours
            startedAt: (parsed.durationMinutes && !newTask.startedAt) ? new Date().toISOString() : newTask.startedAt
         };
         
         // Update optimistic state with AI details
         setTasks(prev => prev.map(t => t.id === tempId ? newTask : t));
      }
      // 3. Save to Firestore
      await FirestoreService.saveTask(user.uid, newTask);
    } catch (err) {
      console.error("Task add error", err);
    } finally {
      setIsAddingTask(false);
    }
  };

  const toggleTask = (id: string) => {
    if(!user) return;
    const task = tasks.find(t => t.id === id);
    if(task) {
       const updated = { ...task, isCompleted: !task.isCompleted };
       setTasks(prev => prev.map(t => t.id === id ? updated : t));
       FirestoreService.saveTask(user.uid, updated);
    }
  };
  
  const handleDeleteTask = (id: string) => {
    if(!user) return;
    const taskToDelete = tasks.find(t => t.id === id);
    
    // Optimistic delete
    setTasks(prev => prev.filter(t => t.id !== id));
    FirestoreService.deleteTask(user.uid, id);

    // Show Toast with Undo
    showToast("Task deleted", "Undo", () => {
       if(taskToDelete) {
          setTasks(prev => [...prev, taskToDelete]);
          FirestoreService.saveTask(user.uid, taskToDelete);
       }
    });
  };

  const saveSleep = (hours: number, date?: string) => {
    if(!user) return;
    const targetDate = date || toLocalDateString(new Date());
    setSleepRecords(prev => ({ ...prev, [targetDate]: hours }));
    // Update dailyMetrics collection
    FirestoreService.updateDailyMetric(user.uid, targetDate, { sleepHours: hours });
    setSleepModalOpen(false);
  };

  const handleAddHabit = (title: string, category: 'Morning' | 'Afternoon' | 'Evening' | 'Anytime' = 'Anytime', reminderTime?: string) => {
    if(!user) return;
    const newHabit: Habit = {
      id: Date.now().toString(),
      title: title,
      category: category,
      completedDates: [],
      reminderTime: reminderTime
    };
    setHabits([...habits, newHabit]);
    FirestoreService.saveHabit(user.uid, newHabit);
  };

  const toggleHabit = (id: string, dateOverride?: string) => {
    if(!user) return;
    const dateToToggle = dateOverride || toLocalDateString(new Date());
    const habit = habits.find(h => h.id === id);
    if (habit) {
      const dates = habit.completedDates || [];
      const isDone = dates.includes(dateToToggle);
      const updatedDates = isDone ? dates.filter(d => d !== dateToToggle) : [...dates, dateToToggle];
      const updatedHabit = { ...habit, completedDates: updatedDates };
      
      setHabits(prev => prev.map(h => h.id === id ? updatedHabit : h));
      FirestoreService.saveHabit(user.uid, updatedHabit);
    }
  };

  const deleteHabit = (id: string) => {
    if(!user) return;
    setHabits(prev => prev.filter(h => h.id !== id));
    FirestoreService.deleteHabit(user.uid, id);
  };

  const handleEditHabit = (id: string, updates: Partial<Habit>) => {
    if(!user) return;
    const habit = habits.find(h => h.id === id);
    if(habit) {
       const updated = { ...habit, ...updates };
       setHabits(prev => prev.map(h => h.id === id ? updated : h));
       FirestoreService.saveHabit(user.uid, updated);
    }
  };

  const updateWater = (deltaMl: number) => {
    if(!user) return;
    const today = toLocalDateString(new Date());
    const current = waterLogs[today] || 0;
    const newVal = Math.max(0, current + deltaMl);
    setWaterLogs(prev => ({ ...prev, [today]: newVal }));
    // Update dailyMetrics collection
    FirestoreService.updateDailyMetric(user.uid, today, { waterIntake: newVal });
  };
  
  const setWaterForDate = (date: string, amount: number) => {
     if(!user) return;
     setWaterLogs(prev => ({ ...prev, [date]: amount }));
     // Update dailyMetrics collection
     FirestoreService.updateDailyMetric(user.uid, date, { waterIntake: amount });
  };

  const saveFocusSession = (minutes: number, strikes: number, success: boolean) => {
    if (!user) return;
    const log: FocusLog = {
      date: toLocalDateString(new Date()),
      durationMinutes: minutes,
      success: success,
      strikes: strikes
    };
    setFocusLogs(prev => [...prev, log]);
    FirestoreService.saveFocusLog(user.uid, log);
  };

  const handleLogout = () => {
    auth.signOut();
  };

  const handleRegionChange = (newRegion: 'USA' | 'India') => {
    setRegion(newRegion);
    if(user) FirestoreService.updateUserDocument(user.uid, { region: newRegion });
  };

  // --- PULSE CHECK REMOVAL ---
  const confirmRemovePulseCheck = (id: string) => {
     setPulseCheckToRemove(id);
  };

  const handleRemovePulseCheck = () => {
     if (!pulseCheckToRemove || !user) return;
     
     const today = new Date().toISOString().split('T')[0];
     const newHidden = [...hiddenPulseChecks, pulseCheckToRemove];
     setHiddenPulseChecks(newHidden);
     
     // Persist for the day
     const storageKey = `thrivio_hidden_pulse_${user.uid}`;
     localStorage.setItem(storageKey, JSON.stringify({
        date: today,
        items: newHidden
     }));
     
     setPulseCheckToRemove(null);
  };

  const handleQuickLogMedication = async () => {
    if (!user) return;
    const today = toLocalDateString(new Date());
    
    // 1. Identify pending medications
    const pendingMeds = medications.filter(m => !m.takenDates?.includes(today));
    
    // Check if there is a linked "Medication" habit
    const linkedHabit = habits.find(h => 
       h.title.toLowerCase().includes('medication') || 
       h.title.toLowerCase().includes('meds')
    );
    const linkedHabitNeedsUpdate = linkedHabit && !linkedHabit.completedDates.includes(today);

    if (pendingMeds.length === 0 && !linkedHabitNeedsUpdate) {
       if (medications.length === 0 && !linkedHabit) {
          setView(ViewState.HEALTH);
          showToast("No medications set. Add one in Health tab.");
       } else {
          showToast("All medications for today are already logged.");
       }
       return;
    }

    // 2. Optimistic Update State
    const previousMeds = [...medications];
    const previousHabits = [...habits];

    // Update Medications
    const newMeds = medications.map(m => {
       if (!m.takenDates?.includes(today)) {
           return { ...m, takenDates: [...(m.takenDates || []), today] };
       }
       return m;
    });
    setMedications(newMeds);

    // Update Linked Habit
    if (linkedHabitNeedsUpdate) {
       toggleHabit(linkedHabit.id, today);
    }
    
    // 3. Persist
    pendingMeds.forEach(m => {
       const updated = { ...m, takenDates: [...(m.takenDates || []), today] };
       FirestoreService.saveMedication(user.uid, updated);
    });

    // 4. Toast with Undo
    showToast(
       `Recorded dose${pendingMeds.length > 1 ? 's' : ''}${linkedHabitNeedsUpdate ? ' & updated habit' : ''}.`,
       "Undo",
       () => {
          // Revert Logic
          setMedications(previousMeds);
          pendingMeds.forEach(m => {
             FirestoreService.saveMedication(user.uid, m); // Save original state
          });
          
          if (linkedHabitNeedsUpdate) {
             // Revert habit by toggling again (which removes the date)
             toggleHabit(linkedHabit.id, today);
          }
       }
    );
  };

  // --- RENDER HELPERS ---

  if (loading) return <div className="min-h-screen bg-black flex items-center justify-center text-white animate-pulse font-display text-xl">Loading System...</div>;
  if (!user) return <LoginPage onLoginSuccess={() => {}} />;

  const todayStr = toLocalDateString(new Date());
  
  const visibleTasks = tasks.filter(t => !t.isCompleted || t.date === todayStr);
  const pendingCount = tasks.filter(t => !t.isCompleted).length;
  
  const sortedTasks = [...visibleTasks].sort((a, b) => {
      if (a.isCompleted === b.isCompleted) return 0;
      return a.isCompleted ? 1 : -1;
  });

  const waterIntakeMl = waterLogs[todayStr] || 0;
  const waterProgress = Math.min((waterIntakeMl / 2400) * 100, 100);

  // Derive Medication Button State
  const pendingMedsToday = medications.filter(m => !m.takenDates?.includes(todayStr));
  const hasMedications = medications.length > 0;
  const allMedsTaken = hasMedications && pendingMedsToday.length === 0;

  const renderHome = () => {
    const dateDisplay = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase();
    
    const showMedication = !hiddenPulseChecks.includes('medication');
    const showWorkout = !hiddenPulseChecks.includes('workout');
    const showHydration = !hiddenPulseChecks.includes('hydration');
    const hasVisiblePulseChecks = showMedication || showWorkout || showHydration;

    return (
      <div className="max-w-3xl mx-auto space-y-8 animate-fade-in pb-20 mt-4">
         
         {/* Header */}
         <div className="flex justify-between items-start">
           <div>
              <div className="flex items-center gap-2 text-mono-success font-num text-xs font-bold uppercase tracking-widest mb-2">
                 <Sun size={12} /> {dateDisplay}
              </div>
              <h1 className="text-4xl md:text-5xl font-display font-bold text-white leading-tight">
                 {getTimeGreeting()}, {userDoc?.profile?.fullName?.split(' ')[0] || 'User'}
              </h1>
           </div>
           <div className="w-12 h-12 rounded-full border-[3px] border-[#333] flex items-center justify-center relative">
               <span className="text-[12px] font-bold font-num text-white">0%</span>
               <div className="absolute top-0 right-0 w-2.5 h-2.5 bg-[#333] rounded-full" />
           </div>
         </div>

         {/* Pulse Checks Grid */}
         {hasVisiblePulseChecks && (
            <div>
               <h3 className="text-xs font-bold font-body text-[#666] uppercase tracking-wider mb-3 ml-1">Pulse Checks</h3>
               <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  
                  {/* Medication Card */}
                  {showMedication && (
                     <div className="bg-[#1E1E1E] p-5 rounded-[20px] border border-[#2A2A2A] relative group hover:border-[#444] transition-colors">
                        <div className="flex justify-between items-start mb-4">
                           <Pill size={20} className={allMedsTaken ? "text-green-500" : "text-white"} />
                           <button 
                              onClick={() => confirmRemovePulseCheck('medication')}
                              className="w-11 h-11 -mr-3 -mt-3 flex items-center justify-center text-[#444] hover:text-white transition-colors"
                              aria-label="Remove Medication Check"
                           >
                              <X size={14}/>
                           </button>
                        </div>
                        <p className="font-bold font-display text-lg text-white mb-4">Medication</p>
                        <button 
                           onClick={handleQuickLogMedication}
                           disabled={allMedsTaken}
                           className={`
                              text-xs font-bold font-body px-4 py-2 rounded-lg transition-all active:scale-95 flex items-center gap-2
                              ${allMedsTaken 
                                 ? 'bg-green-500/10 text-green-500 cursor-default border border-green-500/20' 
                                 : 'bg-[#333] hover:bg-white hover:text-black text-white'}
                           `}
                        >
                           {allMedsTaken ? (
                              <><Check size={12} /> Taken</>
                           ) : (
                              'Taken'
                           )}
                        </button>
                     </div>
                  )}

                  {/* Workout Card */}
                  {showWorkout && (
                     <div className="bg-[#1E1E1E] p-5 rounded-[20px] border border-[#2A2A2A] group hover:border-[#444] transition-colors">
                        <div className="flex justify-between items-start mb-4">
                           <Dumbbell size={20} className="text-white" />
                           <button 
                              onClick={() => confirmRemovePulseCheck('workout')}
                              className="w-11 h-11 -mr-3 -mt-3 flex items-center justify-center text-[#444] hover:text-white transition-colors"
                              aria-label="Remove Workout Check"
                           >
                              <X size={14}/>
                           </button>
                        </div>
                        <p className="font-bold font-display text-lg text-white mb-4">Workout Check</p>
                        <button 
                           onClick={() => setView(ViewState.HEALTH)}
                           className="bg-[#333] hover:bg-white hover:text-black text-white text-xs font-bold font-body px-4 py-2 rounded-lg transition-colors"
                        >
                           Log
                        </button>
                     </div>
                  )}

                  {/* Hydration Card */}
                  {showHydration && (
                     <div className="bg-[#1E1E1E] p-5 rounded-[20px] border border-[#2A2A2A] group hover:border-[#444] transition-colors relative overflow-hidden">
                        <div className="flex justify-between items-start mb-4 relative z-10">
                           <Droplets size={20} className="text-white" />
                           <button 
                              onClick={() => confirmRemovePulseCheck('hydration')}
                              className="w-11 h-11 -mr-3 -mt-3 flex items-center justify-center text-[#444] hover:text-white transition-colors"
                              aria-label="Remove Hydration Check"
                           >
                              <X size={14}/>
                           </button>
                        </div>
                        <p className="font-bold font-display text-lg text-white mb-4 relative z-10">Hydration</p>
                        <button 
                           onClick={() => updateWater(300)} // Log standard 300ml
                           className="relative z-10 bg-[#333] hover:bg-blue-500 hover:text-white text-white text-xs font-bold font-num px-4 py-2 rounded-lg transition-colors"
                        >
                           +300ml
                        </button>
                        <div 
                           className="absolute bottom-0 left-0 w-full bg-white/20 transition-all duration-500" 
                           style={{ height: `${waterProgress}%` }}
                        />
                     </div>
                  )}
               </div>
            </div>
         )}

         {/* Capture Input */}
         <div className="relative group">
            <div className="absolute left-5 top-1/2 -translate-y-1/2 text-[#666] group-focus-within:text-white transition-colors">
               <Mic size={18} />
            </div>
            <input 
               value={newTaskInput}
               onChange={(e) => setNewTaskInput(e.target.value)}
               onKeyDown={(e) => e.key === 'Enter' && handleAddTask()}
               placeholder="Capture task (e.g. 'Read 25m')..." 
               className="w-full h-16 bg-[#121212] border border-[#333] rounded-[24px] pl-12 pr-16 text-white placeholder-[#444] font-body text-lg focus:border-white focus:outline-none transition-all shadow-lg"
            />
            <button 
               onClick={() => handleAddTask()}
               disabled={!newTaskInput}
               className="absolute right-3 top-3 h-10 w-10 bg-white rounded-xl flex items-center justify-center text-black hover:scale-105 hover:bg-gray-200 disabled:opacity-50 transition-all"
            >
               <Plus size={20} />
            </button>
         </div>

         {/* Active Protocol */}
         <div>
            <div className="flex justify-between items-end mb-3 ml-1">
               <h3 className="text-xs font-bold font-body text-[#666] uppercase tracking-wider">Active Protocol</h3>
               <span className="text-[10px] font-bold font-num bg-[#222] text-[#888] px-2 py-1 rounded">{pendingCount} PENDING</span>
            </div>
            
            {sortedTasks.length === 0 ? (
               <div className="h-32 border border-dashed border-[#333] rounded-[20px] flex items-center justify-center text-[#444] text-sm font-body">
                  System Idle. All tasks executed.
               </div>
            ) : (
               <div className="space-y-2">
                  {sortedTasks.slice(0, 5).map(task => (
                     <TaskCard 
                        key={task.id} 
                        task={task} 
                        onToggle={toggleTask} 
                        onDelete={handleDeleteTask}
                     />
                  ))}
                  {sortedTasks.length > 5 && (
                     <div className="text-center text-xs font-body text-[#666] py-2">+{sortedTasks.length - 5} more tasks</div>
                  )}
               </div>
            )}
         </div>

         {/* INSTANT TASK */}
         <div className="space-y-4">
            <InstantTask 
               userId={user.uid}
               onComplete={(task) => setTasks(prev => [...prev, task])}
            />
         </div>

      </div>
    );
  };

  return (
    <div className="min-h-screen bg-black text-white font-body selection:bg-white/20">
      
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden md:flex fixed left-0 top-0 h-screen w-20 border-r border-[#222] flex-col items-center py-8 z-50 bg-black">
         <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center mb-12">
            <span className="text-black font-display font-bold text-xl">T</span>
         </div>
         
         <nav className="flex-1 flex flex-col gap-4 w-full px-4 items-center">
            {[
               { id: ViewState.HOME, icon: Home },
               { id: ViewState.HABITS, icon: LayoutGrid },
               { id: ViewState.FOCUS, icon: Target },
               { id: ViewState.HEALTH, icon: HeartPulse },
               { id: ViewState.REFLECTION, icon: BookOpen },
               { id: ViewState.INSIGHTS, icon: TrendingUp },
            ].map(item => (
               <button 
                  key={item.id}
                  onClick={() => setView(item.id)}
                  title={item.id}
                  className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${view === item.id ? 'bg-white text-black' : 'text-[#666] hover:bg-[#111] hover:text-white'}`}
               >
                  <item.icon size={20} />
               </button>
            ))}
         </nav>

         <div className="px-4 w-full flex justify-center mt-auto">
            <button 
               onClick={() => setView(ViewState.SETTINGS)}
               title="Settings"
               className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${view === ViewState.SETTINGS ? 'bg-white text-black' : 'text-[#666] hover:bg-[#111] hover:text-white'}`}
            >
               <Settings size={20} />
            </button>
         </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="md:ml-20 min-h-screen p-4 md:p-8 pb-24 md:pb-8 relative">
         {view === ViewState.HOME && renderHome()}
         
         {view === ViewState.HABITS && (
             <HabitsPage 
                habits={habits}
                onAddHabit={handleAddHabit}
                onToggleHabit={toggleHabit}
                onDeleteHabit={deleteHabit}
                onEditHabit={handleEditHabit}
                sleepRecords={sleepRecords}
                onLogSleep={(date, hours) => saveSleep(hours, date)}
                waterLogs={waterLogs}
                onLogWater={setWaterForDate}
                highlightHabitId={highlightHabitId} // Added Prop for Deep Linking
             />
         )}

         {view === ViewState.FOCUS && (
             <FocusPage 
               onFocusComplete={saveFocusSession} 
             />
         )}
         
         {view === ViewState.HEALTH && (
            <HealthFitnessPage 
               userId={user.uid}
               sleepRecords={sleepRecords}
               // WORKOUTS
               workoutLogs={workoutLogs}
               onLogWorkout={(log) => {
                  setWorkoutLogs(prev => [...prev, log]);
                  FirestoreService.saveWorkoutLog(user.uid, log);
               }}
               // VITALS
               vitalsLogs={vitalsLogs}
               onLogVitals={(log) => {
                  setVitalsLogs(prev => [...prev, log]);
                  FirestoreService.saveVitalsLog(user.uid, log);
               }}
               // MEDS
               medications={medications}
               onAddMedication={(name, time) => {
                  const newMed: Medication = { id: Date.now().toString(), name, time, takenDates: [] };
                  setMedications(prev => [...prev, newMed]);
                  FirestoreService.saveMedication(user.uid, newMed);
               }}
               onToggleMedication={(id, dateStr) => {
                  const med = medications.find(m => m.id === id);
                  if(med) {
                     const dates = med.takenDates || [];
                     const newDates = dates.includes(dateStr) ? dates.filter(d => d !== dateStr) : [...dates, dateStr];
                     const updated = { ...med, takenDates: newDates };
                     setMedications(prev => prev.map(m => m.id === id ? updated : m));
                     FirestoreService.saveMedication(user.uid, updated);
                  }
               }}
               onDeleteMedication={(id) => {
                  setMedications(prev => prev.filter(m => m.id !== id));
                  FirestoreService.deleteMedication(user.uid, id);
               }}
               // MUSCLES
               muscleLogs={muscleLogs}
               onLogMuscleActivity={(muscles, sets, dateStr, add) => {
                  if (add) {
                     const newLogs = muscles.map(m => ({
                        id: Date.now().toString() + Math.random(),
                        date: dateStr,
                        muscle: m,
                        sets
                     }));
                     setMuscleLogs(prev => [...prev, ...newLogs]);
                     // Save each log
                     newLogs.forEach(log => FirestoreService.saveMuscleLog(user.uid, log));
                  }
               }}
            />
         )}

         {view === ViewState.REFLECTION && (
            <ReflectionPage 
               userId={user.uid}
               region={region}
               visualizationLogs={visualizationLogs}
               onLogVisualization={(min) => {
                  const log: VisualizationLog = { id: Date.now().toString(), date: toLocalDateString(new Date()), durationMinutes: min };
                  setVisualizationLogs(prev => [...prev, log]);
                  FirestoreService.saveVisualizationLog(user.uid, log);
               }}
               reflections={reflections}
               onSaveReflection={(entry) => {
                  setReflections(prev => ({ ...prev, [entry.date]: entry }));
                  FirestoreService.saveReflection(user.uid, entry);
               }}
            />
         )}

         {view === ViewState.INSIGHTS && (
            <InsightsPage 
               habits={habits}
               sleepRecords={sleepRecords}
               reflections={reflections}
               focusLogs={focusLogs}
               visualizationLogs={visualizationLogs}
               tasks={tasks}
               workoutLogs={workoutLogs}
               onSettingsClick={() => setView(ViewState.SETTINGS)}
            />
         )}

         {view === ViewState.SETTINGS && (
            <SettingsPage 
               userId={user.uid}
               onLogout={handleLogout}
               region={region}
               onRegionChange={handleRegionChange}
               onClose={() => setView(ViewState.HOME)}
            />
         )}
      </main>

      {/* MOBILE NAVIGATION */}
      <nav className="md:hidden fixed bottom-0 left-0 w-full bg-black/90 backdrop-blur-xl border-t border-[#222] pb-8 pt-3 px-4 z-50">
         <div className="grid grid-cols-6 items-center justify-items-center">
            {[
               { id: ViewState.HOME, icon: Home },
               { id: ViewState.HABITS, icon: LayoutGrid },
               { id: ViewState.FOCUS, icon: Target },
               { id: ViewState.HEALTH, icon: HeartPulse },
               { id: ViewState.REFLECTION, icon: BookOpen },
               { id: ViewState.INSIGHTS, icon: TrendingUp },
            ].map(item => (
               <button 
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`p-3 rounded-full transition-all ${view === item.id ? 'bg-white text-black' : 'text-[#666] hover:text-white'}`}
               >
                  <item.icon size={20} />
               </button>
            ))}
         </div>
      </nav>

      {/* MODALS */}
      <SleepModal 
         isOpen={sleepModalOpen}
         onClose={() => setSleepModalOpen(false)}
         date={todayStr}
         currentHours={sleepRecords[todayStr] || 7}
         onSave={(h: number) => saveSleep(h)} // Default behavior
      />

      <ConfirmationModal 
         isOpen={!!pulseCheckToRemove}
         onClose={() => setPulseCheckToRemove(null)}
         onConfirm={handleRemovePulseCheck}
         title="Remove Pulse Check"
         message="This will hide this metric card for the rest of the day. It will reappear tomorrow automatically."
      />
      
      {/* GLOBAL TOAST */}
      {toast && (
         <div className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-[100] animate-slide-up">
            <div className="bg-[#333] text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-4 border border-[#444]">
               <span className="text-sm font-medium font-body">{toast.message}</span>
               {toast.action && (
                  <button 
                     onClick={() => { toast.onAction && toast.onAction(); setToast(null); }}
                     className="text-sm font-bold text-blue-400 hover:text-blue-300"
                  >
                     {toast.action}
                  </button>
               )}
            </div>
         </div>
      )}

    </div>
  );
};
