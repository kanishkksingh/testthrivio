
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Check, Trash2, Plus, Edit2, ChevronLeft, ChevronRight, Moon, 
  Activity, ChevronDown, Flame, LayoutGrid, Droplets, Bell, Clock
} from 'lucide-react';
import { Habit } from '../types';
import { 
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, AreaChart, Area
} from 'recharts';
import { WaterTracker } from './WaterTracker';
import { Input } from './Input';
import { Button } from './Button';

interface HabitsPageProps {
  habits: Habit[];
  onAddHabit: (title: string, category: 'Morning' | 'Afternoon' | 'Evening' | 'Anytime', reminderTime?: string) => void;
  onToggleHabit: (id: string, date: string) => void;
  onDeleteHabit: (id: string) => void;
  onEditHabit: (id: string, updates: Partial<Habit>) => void;
  sleepRecords: Record<string, number>;
  onLogSleep: (date: string, hours: number) => void;
  waterLogs: Record<string, number>;
  onLogWater: (date: string, amount: number) => void;
  highlightHabitId?: string | null;
}

// --- CONSTANTS ---
const CATEGORIES = ['Morning', 'Afternoon', 'Evening', 'Anytime'] as const;
type Category = typeof CATEGORIES[number];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const categoryColors: Record<Category, string> = {
  Morning: 'bg-orange-400',
  Afternoon: 'bg-blue-400',
  Evening: 'bg-purple-400',
  Anytime: 'bg-gray-400'
};

// --- SUBCOMPONENT: LOCAL SLEEP MODAL ---
const SleepEntryModal = ({ isOpen, onClose, date, currentHours, onSave }: any) => {
  const [hours, setHours] = useState(currentHours);
  
  useEffect(() => {
    setHours(currentHours);
  }, [currentHours, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
       <div className="bg-[#1E1E1E] p-6 rounded-[24px] border border-[#333] w-full max-w-sm shadow-2xl transform transition-all scale-100">
          <div className="text-center mb-6">
             <h3 className="text-white font-display font-bold text-xl mb-1">Log Sleep History</h3>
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
             <button onClick={() => onSave(hours)} className="flex-1 py-4 rounded-xl font-bold font-display bg-white text-black hover:bg-gray-200 transition-colors">Update Log</button>
          </div>
       </div>
    </div>
  );
};

export const HabitsPage: React.FC<HabitsPageProps> = ({ 
  habits, 
  onAddHabit, 
  onToggleHabit, 
  onDeleteHabit, 
  onEditHabit,
  sleepRecords,
  onLogSleep,
  waterLogs,
  onLogWater,
  highlightHabitId
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isAdding, setIsAdding] = useState(false);
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState<Category>('Morning');
  const [newHabitReminder, setNewHabitReminder] = useState('');
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  // Chart Interaction State
  const [sleepModalOpen, setSleepModalOpen] = useState(false);
  const [selectedChartDate, setSelectedChartDate] = useState<string | null>(null);
  const [selectedSleepValue, setSelectedSleepValue] = useState(7);

  // Notification Permission State
  // FIX: Safely check for Notification existence
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  // Deep Linking Refs
  const habitRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // --- HELPERS ---
  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();
  
  const toDateString = (date: Date) => {
     return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  // Navigation state for the chart/calendar (Monthly view)
  const monthLabel = `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
  const monthKey = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;

  const changeMonth = (offset: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentDate(newDate);
  };

  const isToday = (day: number) => {
    const today = new Date();
    return currentDate.getMonth() === today.getMonth() && 
           currentDate.getFullYear() === today.getFullYear() && 
           day === today.getDate();
  };

  // --- 3-DAY ACTION VIEW CALCULATION (Fixed to Today) ---
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const actionDates = useMemo(() => {
    const dates = [];
    const baseDate = new Date(); // Always start from real Today for the action grid
    
    for (let i = 0; i < 3; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      dates.push(d);
    }
    return dates;
  }, []);

  const formatDateKey = (date: Date) => {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitTitle.trim()) return;
    onAddHabit(newHabitTitle, newHabitCategory, newHabitReminder || undefined);
    setNewHabitTitle('');
    setNewHabitReminder('');
    setIsAdding(false);
  };

  const handleSaveEdit = (id: string) => {
    if (editTitle.trim()) {
      onEditHabit(id, { title: editTitle });
      setEditingId(null);
    }
  };

  const requestNotificationPermission = async () => {
    // FIX: Safety check
    if (typeof Notification === 'undefined') {
      alert("Your browser does not support desktop notifications.");
      return;
    }
    const result = await Notification.requestPermission();
    setPermissionStatus(result);
  };

  // --- NOTIFICATION SCHEDULER ---
  useEffect(() => {
     if (permissionStatus !== 'granted' || typeof Notification === 'undefined') return;

     const checkReminders = () => {
        const now = new Date();
        const currentHour = now.getHours().toString().padStart(2, '0');
        const currentMinute = now.getMinutes().toString().padStart(2, '0');
        const currentTime = `${currentHour}:${currentMinute}`;
        const dateStr = toDateString(now);

        habits.forEach(habit => {
           // Trigger if time matches matches AND not completed today
           if (habit.reminderTime === currentTime && !habit.completedDates.includes(dateStr)) {
               // Simple throttle: Use sessionStorage to avoid double-fire in same minute
               const storageKey = `notif_fired_${habit.id}_${dateStr}_${currentTime}`;
               if (!sessionStorage.getItem(storageKey)) {
                   sessionStorage.setItem(storageKey, 'true');
                   
                   const n = new Notification(`Did you complete ${habit.title}?`, {
                      body: 'Tap to mark as done.',
                      icon: '/icon.png' // Placeholder
                   });
                   
                   n.onclick = () => {
                      window.focus();
                      // If app logic allows, we could auto-navigate or highlight here too
                      // But Deep Link Logic in App.tsx handles the URL routing mostly
                      window.location.href = `?view=HABITS&habitId=${habit.id}`;
                   };
               }
           }
        });
     };

     const interval = setInterval(checkReminders, 60000); // Check every minute
     checkReminders(); // Initial check

     return () => clearInterval(interval);
  }, [habits, permissionStatus]);

  // --- DEEP LINK HIGHLIGHT EFFECT ---
  useEffect(() => {
     if (highlightHabitId && habitRefs.current[highlightHabitId]) {
        const el = habitRefs.current[highlightHabitId];
        if (el) {
           el.scrollIntoView({ behavior: 'smooth', block: 'center' });
           // Trigger visual highlight
           el.classList.add('ring-2', 'ring-white', 'shadow-[0_0_20px_rgba(255,255,255,0.3)]', 'scale-[1.02]');
           setTimeout(() => {
              el.classList.remove('ring-2', 'ring-white', 'shadow-[0_0_20px_rgba(255,255,255,0.3)]', 'scale-[1.02]');
           }, 2000);
        }
     }
  }, [highlightHabitId]);


  // --- DATA: SLEEP OVERVIEW ---
  const { sleepData, avgSleep } = useMemo(() => {
    const days = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());
    const arr = Array.from({ length: days }, (_, i) => i + 1);
    
    let totalSleep = 0;
    let sleepDays = 0;

    const data = arr.map(day => {
      const dateStr = `${monthKey}-${String(day).padStart(2, '0')}`;
      const val = sleepRecords[dateStr];
      const sleep = typeof val === 'number' ? val : null;
      if (sleep !== null) {
         totalSleep += sleep;
         sleepDays++;
      }
      return { day, sleep };
    });

    return {
       sleepData: data,
       avgSleep: sleepDays > 0 ? (totalSleep / sleepDays).toFixed(1) : '0.0'
    };
  }, [sleepRecords, monthKey, currentDate]);

  // --- DATA: MONTHLY EFFICIENCY ---
  const monthlyEfficiency = useMemo(() => {
    if (habits.length === 0) return 0;
    
    const daysInMonth = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());
    const now = new Date();
    // Normalize now to end of day to include today in past check
    now.setHours(23, 59, 59, 999);
    
    let completedSum = 0;
    let possibleSum = 0;

    for (let d = 1; d <= daysInMonth; d++) {
       const dateToCheck = new Date(currentDate.getFullYear(), currentDate.getMonth(), d);
       if (dateToCheck > now) continue; // Don't count future days

       // For this day, how many habits were expected?
       possibleSum += habits.length;
       
       const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
       
       habits.forEach(h => {
          if (h.completedDates.includes(dateStr)) {
             completedSum++;
          }
       });
    }

    return possibleSum === 0 ? 0 : Math.round((completedSum / possibleSum) * 100);
  }, [habits, currentDate]);

  // --- DATA: AVG WATER ---
  const avgWaterIntake = useMemo(() => {
    const currentMonthPrefix = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
    // Get all logs for the current month that have > 0 intake
    const entries = Object.entries(waterLogs).filter(([date, amount]) => date.startsWith(currentMonthPrefix) && (amount as number) > 0);
    
    if (entries.length === 0) return 0;
    
    const total = entries.reduce((acc, [, val]) => acc + (val as number), 0);
    return Math.round(total / entries.length);
  }, [waterLogs, currentDate]);

  // --- DATA: HEATMAP CALENDAR ---
  const heatmapData = useMemo(() => {
    const days = getDaysInMonth(currentDate.getFullYear(), currentDate.getMonth());
    const startDay = getFirstDayOfMonth(currentDate.getFullYear(), currentDate.getMonth());
    
    // Padding for start of month
    const padding = Array(startDay).fill(null);
    
    const dayCells = Array.from({ length: days }, (_, i) => {
       const day = i + 1;
       const dateStr = `${monthKey}-${String(day).padStart(2, '0')}`;
       
       let completedCount = 0;
       habits.forEach(h => {
          if (h.completedDates.includes(dateStr)) completedCount++;
       });
       
       const total = habits.length;
       const intensity = total > 0 ? completedCount / total : 0;
       
       return { day, dateStr, intensity, completedCount, total };
    });

    return [...padding, ...dayCells];
  }, [habits, monthKey, currentDate]);

  return (
    <div className="max-w-4xl mx-auto animate-fade-in pb-20 pt-6 space-y-8">
      
      {/* 1. Header & Actions */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
         <div>
            <h1 className="text-3xl font-display font-bold text-white">Habit Protocol</h1>
            <p className="text-xs text-[#888] font-body mt-1">Build consistency, day by day.</p>
         </div>
         <div className="flex items-center gap-3 w-full md:w-auto">
            {permissionStatus === 'default' && (
               <button 
                  onClick={requestNotificationPermission}
                  className="bg-[#1E1E1E] border border-[#333] hover:border-white text-[#ccc] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all"
               >
                  <Bell size={14} /> Enable Reminders
               </button>
            )}
            <button 
               onClick={() => setIsAdding(!isAdding)}
               className="bg-white text-black px-4 py-2 rounded-xl font-bold flex items-center gap-2 hover:bg-gray-200 transition-colors shadow-lg shadow-white/10 font-body text-sm w-full md:w-auto justify-center"
            >
               <Plus size={16} /> {isAdding ? 'Cancel' : 'New Habit'}
            </button>
         </div>
      </div>

      {/* Add Habit Form */}
      {isAdding && (
        <form onSubmit={handleAddSubmit} className="bg-[#1E1E1E] p-6 rounded-[20px] border border-[#333] animate-slide-up">
           <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                  <div className="md:col-span-6 w-full">
                     <Input 
                        label="Habit Title" 
                        placeholder="e.g. Cold Plunge" 
                        value={newHabitTitle}
                        onChange={(e) => setNewHabitTitle(e.target.value)}
                        autoFocus
                        className="font-body"
                     />
                  </div>
                  <div className="md:col-span-3 w-full">
                     <label className="text-mono-text-secondary text-sm font-medium font-body pl-1 block mb-2">Category</label>
                     <div className="relative">
                        <select 
                           value={newHabitCategory}
                           onChange={(e) => setNewHabitCategory(e.target.value as Category)}
                           className="w-full bg-mono-card border border-mono-border rounded-[14px] h-[50px] pl-4 pr-10 text-white appearance-none focus:border-white outline-none font-body transition-colors cursor-pointer"
                        >
                           {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-[#666] pointer-events-none" size={16} />
                     </div>
                  </div>
                  <div className="md:col-span-3 w-full">
                     <label className="text-mono-text-secondary text-sm font-medium font-body pl-1 block mb-2">Reminder (Opt)</label>
                     <div className="relative">
                        <input 
                           type="time"
                           value={newHabitReminder}
                           onChange={(e) => setNewHabitReminder(e.target.value)}
                           className="w-full bg-mono-card border border-mono-border rounded-[14px] h-[50px] pl-4 pr-10 text-white focus:border-white outline-none font-num transition-colors appearance-none"
                        />
                        <Clock className="absolute right-4 top-1/2 -translate-y-1/2 text-[#666] pointer-events-none" size={16} />
                     </div>
                  </div>
              </div>
              <Button type="submit" className="w-full h-[50px] font-body font-bold">Create Routine</Button>
           </div>
        </form>
      )}

      {/* Daily Protocol (Habit List - 3 Days) */}
      <div className="space-y-2">
         {/* Action Grid Header */}
         <div className="grid grid-cols-[1fr_repeat(3,50px)] md:grid-cols-[1fr_repeat(3,60px)] gap-1 items-end px-4 mb-2">
             <div className="flex items-center gap-2 pb-1">
                 <span className="text-xs font-bold text-[#666] uppercase tracking-wider font-body">Habit Tracker</span>
                 <div className="h-[1px] bg-[#333] flex-1 ml-2 opacity-50"></div>
             </div>
             
             {actionDates.map((d, i) => {
               const isToday = d.toDateString() === today.toDateString();
               return (
                 <div key={i} className="text-center flex flex-col items-center pb-1">
                    <div className={`text-[9px] font-bold uppercase mb-0.5 font-body ${isToday ? 'text-white' : 'text-[#444]'}`}>
                       {i === 0 ? 'TODAY' : i === 1 ? 'TMRW' : d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()}
                    </div>
                    <div className={`text-[10px] font-num font-bold ${isToday ? 'text-white' : 'text-[#666]'}`}>
                       {d.getDate()}
                    </div>
                 </div>
               );
             })}
         </div>

         {/* Habits List */}
         <div className="space-y-3">
            {habits.length === 0 && !isAdding && (
               <div className="text-center py-10 border border-dashed border-[#333] rounded-[24px] text-[#666] font-body">
                  No habits defined. Start your protocol above.
               </div>
            )}

            {CATEGORIES.map(cat => {
               const catHabits = habits.filter(h => h.category === cat);
               if (catHabits.length === 0) return null;

               return (
                  <div key={cat} className="animate-slide-up">
                     <div className="px-4 mb-2 mt-4">
                        <span className="text-[9px] font-bold text-[#444] uppercase tracking-widest font-body">{cat}</span>
                     </div>

                     <div className="space-y-2">
                        {catHabits.map(habit => (
                           <div 
                              key={habit.id} 
                              ref={(el) => { habitRefs.current[habit.id] = el; }}
                              className="grid grid-cols-[1fr_repeat(3,50px)] md:grid-cols-[1fr_repeat(3,60px)] gap-1 items-center px-4 py-3 bg-[#1E1E1E] border border-[#2A2A2A] rounded-xl hover:border-[#444] transition-all group duration-300"
                           >
                               {/* Title & Actions */}
                               <div className="flex items-center justify-between pr-2 overflow-hidden">
                                   <div className="flex items-center gap-3 overflow-hidden">
                                      <div className={`w-1 h-8 rounded-full ${categoryColors[habit.category]} flex-shrink-0`} />
                                      {editingId === habit.id ? (
                                         <input 
                                            value={editTitle}
                                            onChange={(e) => setEditTitle(e.target.value)}
                                            onBlur={() => handleSaveEdit(habit.id)}
                                            onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit(habit.id)}
                                            autoFocus
                                            className="bg-[#121212] border border-[#333] rounded px-2 py-1 text-white text-sm outline-none w-full"
                                         />
                                      ) : (
                                         <div className="flex flex-col overflow-hidden">
                                             <span className="font-bold text-sm text-white truncate font-display">{habit.title}</span>
                                             {habit.reminderTime && (
                                                <span className="text-[10px] text-[#666] flex items-center gap-1 font-num">
                                                   <Bell size={10} /> {habit.reminderTime}
                                                </span>
                                             )}
                                         </div>
                                      )}
                                   </div>
                                   
                                   <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <button onClick={() => { setEditingId(habit.id); setEditTitle(habit.title); }} className="p-1.5 text-[#444] hover:text-white transition-colors">
                                         <Edit2 size={12} />
                                      </button>
                                      <button onClick={() => onDeleteHabit(habit.id)} className="p-1.5 text-[#444] hover:text-red-400 transition-colors">
                                         <Trash2 size={12} />
                                      </button>
                                   </div>
                               </div>

                               {/* Action Checkboxes */}
                               {actionDates.map(date => {
                                  const dateStr = formatDateKey(date);
                                  const isCompleted = habit.completedDates.includes(dateStr);
                                  return (
                                    <div key={dateStr} className="flex justify-center">
                                       <button 
                                         onClick={() => onToggleHabit(habit.id, dateStr)}
                                         className={`
                                           w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 border
                                           ${isCompleted 
                                              ? 'bg-white border-white text-black shadow-[0_0_10px_rgba(255,255,255,0.3)] scale-100' 
                                              : 'bg-[#121212] border-[#333] text-transparent hover:border-[#555] hover:bg-[#1A1A1A]'}
                                         `}
                                       >
                                          <Check size={14} strokeWidth={3} className={isCompleted ? 'scale-100' : 'scale-0'} />
                                       </button>
                                    </div>
                                  );
                               })}
                           </div>
                        ))}
                     </div>
                  </div>
               );
            })}
         </div>
      </div>

      {/* 2. Water Tracker (Page-scoped component) */}
      <WaterTracker 
         date={toDateString(currentDate)}
         currentIntake={waterLogs[toDateString(currentDate)] || 0}
         onUpdateIntake={(amount) => onLogWater(toDateString(currentDate), amount)}
      />

      {/* 3. Sleep Overview */}
      <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-[24px] p-6 relative overflow-hidden">
         <div className="flex justify-between items-center mb-6 relative z-10">
            <div>
               <h2 className="text-lg font-bold font-display text-white flex items-center gap-2">
                  <Moon size={18} className="text-blue-400" />
                  Sleep Recovery
               </h2>
               <p className="text-[10px] text-[#666] font-body uppercase tracking-wider mt-1">Monthly Trend Analysis</p>
            </div>
            
            <div className="bg-[#121212] rounded-xl px-4 py-2 border border-[#333] flex items-center gap-3">
               <span className="text-[10px] text-[#666] font-bold uppercase tracking-wider font-body">Avg Sleep</span>
               <span className="text-xl font-bold text-blue-400 font-num">{avgSleep}h</span>
            </div>
         </div>

         <div className="h-[200px] w-full font-num text-[10px] relative z-10 min-w-0" style={{ height: 200, minWidth: 0 }}>
            <ResponsiveContainer width="100%" height="100%" debounce={50} minWidth={0}>
               <AreaChart data={sleepData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  onClick={(e) => {
                     if (e && e.activeLabel) {
                        const day = e.activeLabel;
                        const dateStr = `${monthKey}-${String(day).padStart(2, '0')}`;
                        const record = sleepData.find(d => d.day === parseInt(day));
                        setSelectedChartDate(dateStr);
                        setSelectedSleepValue(record?.sleep || 7);
                        setSleepModalOpen(true);
                     }
                  }}
               >
                  <defs>
                    <linearGradient id="colorSleep" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: '#666', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 12]} tick={{ fill: '#666' }} hide />
                  <Tooltip 
                     contentStyle={{ backgroundColor: '#000', border: '1px solid #333', borderRadius: '12px' }}
                     itemStyle={{ fontSize: '12px', color: '#fff' }}
                     labelStyle={{ color: '#888', marginBottom: '4px' }}
                     formatter={(value: any) => [`${value} hrs`, 'Sleep']}
                     labelFormatter={(label) => `${MONTH_NAMES[currentDate.getMonth()].slice(0,3)} ${label}`}
                  />
                  <Area type="monotone" dataKey="sleep" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorSleep)" connectNulls />
               </AreaChart>
            </ResponsiveContainer>
            <div className="absolute top-2 right-2 text-[10px] text-[#444] pointer-events-none font-body">Click point to log sleep</div>
         </div>
      </div>

      {/* 5. Consistency Map (Compacted) */}
      <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-[20px] p-3 relative overflow-hidden">
         {/* Header */}
         <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-3 gap-2">
            <div>
               <h2 className="text-base font-bold font-display text-white flex items-center gap-2">
                  <LayoutGrid size={16} className="text-green-400" />
                  Consistency Map
               </h2>
               <p className="text-[9px] text-[#666] font-body uppercase tracking-wider mt-0.5">Monthly Completion Heatmap</p>
            </div>
            
            {/* Month Navigation */}
            <div className="flex items-center gap-1 bg-[#121212] rounded-lg p-0.5 border border-[#333]">
               <button onClick={() => changeMonth(-1)} className="p-1 hover:text-white text-[#666] transition-colors"><ChevronLeft size={12}/></button>
               <span className="text-[10px] font-bold font-num text-white min-w-[80px] text-center">{monthLabel}</span>
               <button onClick={() => changeMonth(1)} className="p-1 hover:text-white text-[#666] transition-colors"><ChevronRight size={12}/></button>
            </div>
         </div>

         <div className="flex flex-col md:flex-row gap-4">
            {/* Left: Stats Column (Compacted) */}
            <div className="w-full md:w-28 bg-[#121212] border border-[#333] rounded-[16px] p-2.5 flex flex-col gap-2 relative overflow-hidden flex-shrink-0">
                {/* Efficiency Stat */}
                <div>
                   <p className="text-[9px] font-bold text-[#666] uppercase tracking-wider font-body flex items-center gap-2">
                      <Activity size={10} /> Efficiency
                   </p>
                   <div className="mt-1">
                      <span className="text-xl font-bold text-white font-num tracking-tighter">{monthlyEfficiency}%</span>
                   </div>
                </div>

                {/* Avg Water Stat (New) */}
                <div>
                   <p className="text-[9px] font-bold text-[#666] uppercase tracking-wider font-body flex items-center gap-2">
                      <Droplets size={10} /> Avg Water
                   </p>
                   <div className="mt-1 flex items-baseline gap-1">
                      <span className="text-lg font-bold text-blue-400 font-num tracking-tighter">{avgWaterIntake}</span>
                      <span className="text-[8px] text-[#666] font-body">ml</span>
                   </div>
                </div>
                
                {/* Decorative BG Icon */}
                <div className="absolute right-[-10px] bottom-[-10px] opacity-5 pointer-events-none">
                   <Flame size={50} className="text-white" />
                </div>
            </div>

            {/* Right: Calendar Grid */}
            <div className="flex-1">
                 <div className="grid grid-cols-7 gap-1 text-center mb-1">
                    {['S','M','T','W','T','F','S'].map(d => (
                       <div key={d} className="text-[8px] font-bold text-[#444] py-0.5">{d}</div>
                    ))}
                 </div>

                 <div className="grid grid-cols-7 gap-1">
                    {heatmapData.map((cell, i) => {
                       if (!cell) return <div key={i} className="aspect-square" />;
                       
                       const { day, intensity, completedCount, total } = cell;
                       const isCurrentDay = isToday(day);

                       // Color Logic
                       // Update: Enhanced white intensity for better visual feedback as requested
                       let bgClass = 'bg-[#121212] border-[#2A2A2A]';
                       let textClass = 'text-[#666]';

                       if (intensity > 0) {
                          if (intensity === 1) { 
                             bgClass = 'bg-white border-white shadow-[0_0_8px_rgba(255,255,255,0.4)]'; 
                             textClass = 'text-black font-extrabold'; 
                          }
                          else if (intensity >= 0.7) { bgClass = 'bg-white/80 border-transparent'; textClass = 'text-black font-bold'; }
                          else if (intensity >= 0.4) { bgClass = 'bg-white/40 border-transparent'; textClass = 'text-white font-bold'; }
                          else { bgClass = 'bg-white/15 border-transparent'; textClass = 'text-white'; }
                       }
                       
                       const activeClass = isCurrentDay 
                          ? 'ring-1 ring-white ring-offset-1 ring-offset-[#1E1E1E] z-10' 
                          : '';

                       return (
                          <div key={i} className="aspect-square flex flex-col items-center justify-center relative group">
                             <div className={`w-full h-full rounded-md border flex items-center justify-center transition-all duration-300 ${bgClass} ${activeClass}`}>
                                <span className={`text-[9px] font-num font-bold ${textClass}`}>
                                   {day}
                                </span>
                             </div>
                             
                             {/* Tooltip */}
                             <div className="absolute bottom-full mb-2 bg-black border border-[#333] px-2 py-1 rounded text-[10px] text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 shadow-xl">
                                {completedCount}/{total} Habits {isCurrentDay ? '(Today)' : ''}
                             </div>
                          </div>
                       );
                    })}
                 </div>
            </div>
         </div>
      </div>

      {/* Sleep Modal */}
      <SleepEntryModal 
        isOpen={sleepModalOpen}
        onClose={() => setSleepModalOpen(false)}
        date={selectedChartDate}
        currentHours={selectedSleepValue}
        onSave={(h: number) => {
           if (selectedChartDate) onLogSleep(selectedChartDate, h);
           setSleepModalOpen(false);
        }}
      />
    </div>
  );
};
