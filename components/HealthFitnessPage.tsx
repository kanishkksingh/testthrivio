
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Activity, Scale, Plus, Calendar, Dumbbell, HeartPulse, 
  ChevronRight, TrendingUp, Pill, Check, Trash2, Clock, 
  Play, Timer, RefreshCw, Youtube, Zap, Info, ChevronLeft, BarChart3
} from 'lucide-react';
import { Button } from './Button';
import { Input } from './Input';
import { WorkoutLog, VitalsLog, Medication, MuscleLog } from '../types';
import { 
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  CartesianGrid, AreaChart, Area, BarChart, Bar
} from 'recharts';
import { generateFitnessPlan } from '../services/geminiService';
import * as FirestoreService from '../services/firestoreService';

// --- TYPES FOR FITNESS GENERATOR ---
interface Exercise {
  name: string;
  sets: string;
  reps: string;
  rest: number; // seconds
  videoQuery: string;
}

interface DaySchedule {
  day: string;
  focus: string;
  exercises: Exercise[];
}

interface FitnessPlan {
  planName: string;
  goalSummary: string;
  schedule: DaySchedule[];
}

interface HealthFitnessPageProps {
  userId: string;
  sleepRecords: Record<string, number>;
  onLogWorkout: (log: WorkoutLog) => void;
  workoutLogs: WorkoutLog[];
  onLogVitals: (log: VitalsLog) => void;
  vitalsLogs: VitalsLog[];
  medications: Medication[];
  onAddMedication: (name: string, time: string) => void;
  onToggleMedication: (id: string, dateStr: string) => void;
  onDeleteMedication: (id: string) => void;
  muscleLogs: MuscleLog[];
  onLogMuscleActivity: (muscles: string[], sets: number, date: string, add: boolean) => void;
}

const GOAL_OPTIONS = ["Muscle Gain", "Fat Loss", "Strength", "Endurance", "Mobility"];
const EQUIPMENT_OPTIONS = ["Full Gym", "Dumbbells Only", "Bodyweight", "Home Gym", "Bands"];

export const HealthFitnessPage: React.FC<HealthFitnessPageProps> = ({ 
  userId,
  onLogWorkout, workoutLogs, onLogVitals, vitalsLogs,
  medications, onAddMedication, onToggleMedication, onDeleteMedication,
  muscleLogs, onLogMuscleActivity
}) => {
  const [activeTab, setActiveTab] = useState<'fitness' | 'health'>('fitness');
  
  // --- FITNESS GENERATOR STATE ---
  const [fitnessPlan, setFitnessPlan] = useState<FitnessPlan | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeDayIndex, setActiveDayIndex] = useState(0);

  // Exercise Completion State: { "DayIndex-ExerciseIndex": boolean }
  const [completedExercises, setCompletedExercises] = useState<Record<string, boolean>>({});

  // Load Plan and Progress from Firestore
  useEffect(() => {
    const loadPlan = async () => {
      try {
        const userDoc = await FirestoreService.getUserDocument(userId);
        if (userDoc) {
          if (userDoc.fitnessPlan) setFitnessPlan(userDoc.fitnessPlan);
          if (userDoc.fitnessProgress) setCompletedExercises(userDoc.fitnessProgress);
        }
      } catch (err) {
        console.error("Error loading fitness plan", err);
      }
    };
    loadPlan();
  }, [userId]);

  // Form State
  const [formData, setFormData] = useState({
    age: '',
    weight: '',
    height: '',
    gender: 'Male',
    frequency: 4,
    notes: ''
  });
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>([]);

  // Timer State
  const [restTimer, setRestTimer] = useState<{ exIndex: number; timeLeft: number } | null>(null);
  const timerRef = useRef<any>(null);

  // --- HEALTH STATE (Biometrics & Meds) ---
  const [weight, setWeight] = useState('');
  const [showMedForm, setShowMedForm] = useState(false);
  const [medName, setMedName] = useState('');
  const [medTime, setMedTime] = useState('');
  const [chartDate, setChartDate] = useState(new Date());

  // --- HELPERS ---
  const toggleSelection = (item: string, list: string[], setList: (l: string[]) => void) => {
    const safeList = list || [];
    if (safeList.includes(item)) {
      setList(safeList.filter(i => i !== item));
    } else {
      setList([...safeList, item]);
    }
  };

  const handleGeneratePlan = async () => {
    if (selectedGoals.length === 0 || selectedEquipment.length === 0 || !formData.age) {
      alert("Please fill in your profile, goals, and equipment.");
      return;
    }

    setIsGenerating(true);
    const profile = { 
      age: formData.age, 
      height: formData.height, 
      weight: formData.weight, 
      gender: formData.gender 
    };

    try {
      const plan = await generateFitnessPlan(
        profile, 
        selectedEquipment, 
        selectedGoals, 
        formData.frequency, 
        formData.notes
      );

      if (plan) {
        setFitnessPlan(plan);
        setCompletedExercises({});
        setActiveDayIndex(0);
        // Save to Firestore
        await FirestoreService.updateUserDocument(userId, { fitnessPlan: plan, fitnessProgress: {} });
      }
    } catch (error: any) {
      console.error(error);
      alert(`Error: ${error.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegeneratePlan = async () => {
    if (window.confirm("Are you sure you want to regenerate your entire protocol? This will delete your current plan and progress.")) {
      setFitnessPlan(null);
      setCompletedExercises({});
      // Update Firestore
      FirestoreService.updateUserDocument(userId, { fitnessPlan: null, fitnessProgress: null });
    }
  };

  const toggleExerciseCompletion = (dayIndex: number, exIndex: number) => {
    const key = `${dayIndex}-${exIndex}`;
    const isCurrentlyDone = !!completedExercises[key];
    const todayStr = new Date().toISOString().split('T')[0];
    
    // Update UI
    const newProgress = {
       ...completedExercises,
       [key]: !isCurrentlyDone
    };
    setCompletedExercises(newProgress);

    // Save Progress to Firestore
    FirestoreService.updateUserDocument(userId, { fitnessProgress: newProgress });

    // Log Muscle Progress Logic
    if (fitnessPlan && fitnessPlan.schedule && fitnessPlan.schedule[dayIndex]) {
       const day = fitnessPlan.schedule[dayIndex];
       const exercise = day.exercises?.[exIndex];
       
       if (day && exercise) {
          const focusStr = day.focus || "";
          const muscles = focusStr.split(/[,&/]/).map(m => m.trim()).filter(m => m.length > 0);
          const sets = parseInt(exercise.sets || "3") || 3;
          onLogMuscleActivity(muscles, sets, todayStr, !isCurrentlyDone);
       }
    }
  };

  const startRestTimer = (exIndex: number, duration: number) => {
    if (restTimer && restTimer.exIndex === exIndex) {
      if (timerRef.current) clearInterval(timerRef.current);
      setRestTimer(null);
      return;
    }
    if (timerRef.current) clearInterval(timerRef.current);
    setRestTimer({ exIndex, timeLeft: duration });
    timerRef.current = setInterval(() => {
      setRestTimer(prev => {
        if (!prev || prev.timeLeft <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return null;
        }
        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);
  };

  useEffect(() => {
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  // Health Tab Handlers
  const handleLogWeight = () => {
    if (!weight) return;
    onLogVitals({
      id: Date.now().toString(),
      date: new Date().toISOString().split('T')[0],
      weight: parseFloat(weight)
    });
    setWeight('');
  };

  const handleAddMed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName || !medTime) return;
    onAddMedication(medName, medTime);
    setMedName('');
    setMedTime('');
    setShowMedForm(false);
  };

  const changeChartMonth = (offset: number) => {
    const newDate = new Date(chartDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setChartDate(newDate);
  };

  // Derived Values
  const sortedVitals = [...vitalsLogs].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const latestWeight = sortedVitals.slice().reverse().find(l => l.weight)?.weight || 0;
  const previousWeight = sortedVitals.slice().reverse().slice(1).find(l => l.weight)?.weight || 0;
  const weightDiff = latestWeight && previousWeight ? latestWeight - previousWeight : 0;
  const today = new Date().toISOString().split('T')[0];

  // Monthly Chart Data
  const getMonthData = () => {
    const year = chartDate.getFullYear();
    const month = chartDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const data = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const weightLog = vitalsLogs.find(v => v.date === dateStr);
      let takenCount = 0;
      let totalMeds = medications.length;
      medications.forEach(m => {
          if ((m.takenDates || []).includes(dateStr)) takenCount++;
      });
      const medAdherence = totalMeds > 0 ? (takenCount / totalMeds) * 100 : 0;

      data.push({
        date: dateStr,
        day: d,
        weight: weightLog?.weight || null,
        medAdherence: medAdherence
      });
    }
    return data;
  };

  // Muscle Growth Analysis Data
  const muscleGrowthData = useMemo(() => {
    const agg: Record<string, number> = {};
    muscleLogs.forEach(log => {
      const key = log.muscle.replace('Only', '').trim(); 
      agg[key] = (agg[key] || 0) + log.sets;
    });
    return Object.entries(agg)
      .map(([name, totalSets]) => ({ name, totalSets }))
      .sort((a, b) => b.totalSets - a.totalSets);
  }, [muscleLogs]);

  const monthlyData = getMonthData();
  const monthLabel = chartDate.toLocaleString('default', { month: 'long', year: 'numeric' });

  return (
    <div className="max-w-4xl mx-auto animate-fade-in pb-20 space-y-6">
      
      {/* HEADER WITH TABS */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 sticky top-0 bg-black/95 backdrop-blur z-20 pt-4 pb-2 border-b border-[#222]">
         <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
               <Activity size={20} className="text-white" />
            </div>
            <div>
               <h1 className="text-2xl font-bold font-display text-white">Wellness Hub</h1>
               <p className="text-xs text-[#888] font-body">Manage your physical protocol</p>
            </div>
         </div>
         
         <div className="flex p-1 bg-[#1E1E1E] border border-[#333] rounded-xl w-full md:w-auto">
            <button
               onClick={() => setActiveTab('fitness')}
               className={`flex-1 md:w-32 flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-bold transition-all duration-300 font-display ${
                  activeTab === 'fitness' 
                  ? 'bg-[#333] text-white shadow-sm' 
                  : 'text-[#666] hover:text-[#999]'
               }`}
            >
               <Dumbbell size={16} />
               Fitness
            </button>
            <button
               onClick={() => setActiveTab('health')}
               className={`flex-1 md:w-32 flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-bold transition-all duration-300 font-display ${
                  activeTab === 'health' 
                  ? 'bg-[#333] text-white shadow-sm' 
                  : 'text-[#666] hover:text-[#999]'
               }`}
            >
               <HeartPulse size={16} />
               Health
            </button>
         </div>
      </div>

      {/* --- FITNESS TAB --- */}
      {activeTab === 'fitness' && (
         <div className="animate-slide-up space-y-8">
            
            {/* STATE A: INTAKE FORM */}
            {!fitnessPlan ? (
               <div className="bg-mono-card border border-mono-border rounded-[24px] p-6 md:p-8">
                  <div className="flex items-center gap-3 mb-6">
                     <div className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center">
                        <Zap size={20} className="text-white" />
                     </div>
                     <div>
                        <h2 className="text-2xl font-display font-bold text-white">AI Protocol Generator</h2>
                        <p className="text-xs font-body text-mono-text-tertiary">Design a personalized hypertrophy or strength plan.</p>
                     </div>
                  </div>

                  <div className="space-y-8">
                     {/* 1. Biometrics */}
                     <div>
                        <h3 className="text-xs font-bold font-body text-[#666] uppercase tracking-wider mb-3">Biometrics</h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                           <Input placeholder="Age" value={formData.age} onChange={e => setFormData({...formData, age: e.target.value})} className="font-num"/>
                           <Input placeholder="Weight (kg)" value={formData.weight} onChange={e => setFormData({...formData, weight: e.target.value})} className="font-num"/>
                           <Input placeholder="Height (cm)" value={formData.height} onChange={e => setFormData({...formData, height: e.target.value})} className="font-num"/>
                           <div className="relative">
                              <select 
                                 value={formData.gender}
                                 onChange={e => setFormData({...formData, gender: e.target.value})}
                                 className="w-full h-[50px] bg-mono-card border border-mono-border rounded-[14px] px-4 text-white appearance-none focus:border-white outline-none font-body"
                              >
                                 <option>Male</option>
                                 <option>Female</option>
                              </select>
                              <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-[#666]" size={16}/>
                           </div>
                        </div>
                     </div>

                     {/* 2. Goals */}
                     <div>
                        <h3 className="text-xs font-bold font-body text-[#666] uppercase tracking-wider mb-3">Primary Goals</h3>
                        <div className="flex flex-wrap gap-2">
                           {GOAL_OPTIONS.map(goal => (
                              <button
                                 key={goal}
                                 onClick={() => toggleSelection(goal, selectedGoals, setSelectedGoals)}
                                 className={`px-4 py-2 rounded-full text-sm font-bold font-body border transition-all ${(selectedGoals || []).includes(goal) ? 'bg-white text-black border-white' : 'bg-[#121212] text-[#888] border-[#333] hover:border-[#666]'}`}
                              >
                                 {goal}
                              </button>
                           ))}
                        </div>
                     </div>

                     {/* 3. Equipment */}
                     <div>
                        <h3 className="text-xs font-bold font-body text-[#666] uppercase tracking-wider mb-3">Available Equipment</h3>
                        <div className="flex flex-wrap gap-2">
                           {EQUIPMENT_OPTIONS.map(eq => (
                              <button
                                 key={eq}
                                 onClick={() => toggleSelection(eq, selectedEquipment, setSelectedEquipment)}
                                 className={`px-4 py-2 rounded-full text-sm font-bold font-body border transition-all ${(selectedEquipment || []).includes(eq) ? 'bg-white text-black border-white' : 'bg-[#121212] text-[#888] border-[#333] hover:border-[#666]'}`}
                              >
                                 {eq}
                              </button>
                           ))}
                        </div>
                     </div>

                     {/* 4. Frequency Slider */}
                     <div>
                        <div className="flex justify-between mb-2">
                           <h3 className="text-xs font-bold font-body text-[#666] uppercase tracking-wider">Frequency</h3>
                           <span className="text-lg font-bold font-num text-white">{formData.frequency} <span className="text-sm font-body">Days / Week</span></span>
                        </div>
                        <input 
                           type="range" min="1" max="7" step="1"
                           value={formData.frequency}
                           onChange={e => setFormData({...formData, frequency: parseInt(e.target.value)})}
                           className="w-full h-2 bg-[#333] rounded-lg appearance-none cursor-pointer accent-white"
                        />
                     </div>

                     {/* 5. Notes */}
                     <div>
                        <h3 className="text-xs font-bold font-body text-[#666] uppercase tracking-wider mb-3">Injuries / Focus Areas</h3>
                        <textarea 
                           className="w-full bg-[#121212] border border-[#333] rounded-xl p-4 text-white placeholder-[#444] focus:border-white outline-none resize-none h-24 font-body"
                           placeholder="e.g. Lower back sensitivity, want to prioritize shoulders..."
                           value={formData.notes}
                           onChange={e => setFormData({...formData, notes: e.target.value})}
                        />
                     </div>

                     <Button onClick={handleGeneratePlan} fullWidth disabled={isGenerating}>
                        {isGenerating ? (
                           <div className="flex items-center gap-2 font-display"><RefreshCw className="animate-spin" size={18} /> Constructing Protocol...</div>
                        ) : (
                           <span className="font-display">Generate Protocol</span>
                        )}
                     </Button>
                  </div>
               </div>
            ) : (
               /* STATE B: PLAN VIEW */
               <div className="space-y-6">
                  
                  {/* Minimal Header */}
                  <div className="flex justify-between items-center px-1">
                     <div>
                        <h2 className="text-xl md:text-2xl font-display font-bold text-white">{fitnessPlan.planName}</h2>
                     </div>
                     <div className="flex items-center gap-2 text-[10px] font-num text-[#888] bg-[#1E1E1E] px-3 py-1.5 rounded-full border border-[#333]">
                        <Zap size={12}/> {fitnessPlan.schedule.length} Days/Week
                     </div>
                  </div>

                  {/* Weekly Navigation */}
                  <div className="flex overflow-x-auto gap-2 pb-2 scrollbar-hide">
                     {fitnessPlan.schedule.map((day, idx) => (
                        <button
                           key={idx}
                           onClick={() => setActiveDayIndex(idx)}
                           className={`
                              flex-shrink-0 px-5 py-3 rounded-xl transition-all border min-w-[90px]
                              ${idx === activeDayIndex 
                                 ? 'bg-[#E0E0E0] text-black border-white shadow-lg scale-[1.02]' 
                                 : 'bg-[#1E1E1E] text-[#888] border-[#333] hover:border-[#666] hover:text-white'}
                           `}
                        >
                           <span className="block text-[9px] opacity-60 uppercase tracking-wider font-bold font-body mb-0.5">Day {idx + 1}</span>
                           <span className="text-sm font-bold font-display">{day.day.split(' - ')[0]}</span>
                        </button>
                     ))}
                  </div>

                  {/* Exercises List */}
                  <div className="bg-mono-card border border-mono-border rounded-[24px] p-4 md:p-6 min-h-[400px]">
                     <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-bold font-display text-white">
                           {fitnessPlan.schedule[activeDayIndex] && fitnessPlan.schedule[activeDayIndex].day}
                        </h3>
                        <span className="text-[10px] font-bold font-body bg-[#222] text-mono-text-secondary px-3 py-1 rounded-full border border-[#333]">
                           Focus: {fitnessPlan.schedule[activeDayIndex] && fitnessPlan.schedule[activeDayIndex].focus}
                        </span>
                     </div>

                     <div className="space-y-3">
                        {fitnessPlan.schedule[activeDayIndex] && fitnessPlan.schedule[activeDayIndex].exercises && fitnessPlan.schedule[activeDayIndex].exercises.map((ex, i) => {
                           const isResting = restTimer?.exIndex === i;
                           const isDone = completedExercises[`${activeDayIndex}-${i}`];

                           return (
                              <div key={i} className={`bg-[#121212] border rounded-xl p-4 transition-all duration-300 group ${isDone ? 'border-[#333] opacity-60' : 'border-[#333] hover:border-[#555]'}`}>
                                 <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-0">
                                    
                                    {/* Exercise Info */}
                                    <div className="flex flex-col gap-2 pr-4">
                                       <h4 className={`font-bold font-body text-base leading-tight ${isDone ? 'text-[#888] line-through' : 'text-white'}`}>
                                          {ex.name}
                                       </h4>
                                       <div className="flex items-center gap-2 text-xs text-[#888] font-num">
                                          <div className="flex items-center gap-1.5 bg-[#222] px-2 py-1 rounded text-[#ccc] border border-[#333]">
                                             <span className="font-bold">{ex.sets}</span>
                                             <span className="opacity-50 text-[9px] uppercase font-body">Sets</span>
                                          </div>
                                          <span className="text-[#444] text-[10px]">✕</span>
                                          <div className="flex items-center gap-1.5 bg-[#222] px-2 py-1 rounded text-[#ccc] border border-[#333]">
                                             <span className="font-bold">{ex.reps}</span>
                                             <span className="opacity-50 text-[9px] uppercase font-body">Reps</span>
                                          </div>
                                       </div>
                                    </div>

                                    {/* Actions */}
                                    <div className="flex items-center justify-between md:justify-end gap-2 border-t border-[#222] pt-3 md:border-none md:pt-0">
                                       <div className="flex gap-2">
                                          {/* Video Link */}
                                          <button 
                                             onClick={(e) => { e.stopPropagation(); window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(ex.videoQuery)}`, '_blank'); }}
                                             className="h-9 w-9 rounded-lg bg-[#1E1E1E] hover:bg-[#222] text-[#666] hover:text-red-500 flex items-center justify-center border border-[#333] transition-colors"
                                             title="Watch Tutorial"
                                          >
                                             <Youtube size={16} />
                                          </button>

                                          {/* Rest Timer */}
                                          <button 
                                             onClick={(e) => { e.stopPropagation(); startRestTimer(i, ex.rest); }}
                                             className={`
                                                h-9 px-3 rounded-lg flex items-center justify-center gap-2 font-num text-xs font-bold border transition-all min-w-[80px]
                                                ${isResting 
                                                   ? 'bg-blue-500/10 text-blue-400 border-blue-500/30' 
                                                   : 'bg-[#1E1E1E] text-[#666] border-[#333] hover:text-white'}
                                             `}
                                          >
                                             {isResting ? (
                                                <span className="animate-pulse">{restTimer.timeLeft}s</span>
                                             ) : (
                                                <>
                                                   <Timer size={14} /> {ex.rest}s
                                                </>
                                             )}
                                          </button>
                                       </div>

                                       {/* Done Checkbox */}
                                       <button 
                                          onClick={() => toggleExerciseCompletion(activeDayIndex, i)}
                                          className={`h-9 w-12 md:w-10 rounded-lg border flex items-center justify-center transition-all duration-200 ${isDone ? 'bg-white border-white' : 'bg-[#1A1A1A] border-[#333] hover:border-[#666]'}`}
                                       >
                                          {isDone && <Check size={18} className="text-black stroke-[3px]" />}
                                       </button>
                                    </div>
                                 </div>
                              </div>
                           );
                        })}
                     </div>
                  </div>

                  {/* NEW: Muscle Growth Analysis Chart */}
                  <div className="bg-mono-card border border-mono-border rounded-[24px] p-6">
                     <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 bg-orange-500/10 rounded-full flex items-center justify-center">
                           <TrendingUp size={20} className="text-orange-500" />
                        </div>
                        <div>
                           <h3 className="text-lg font-bold font-display text-white">Volume & Growth Analysis</h3>
                           <p className="text-xs font-body text-mono-text-tertiary">Based on ticked exercises (Cumulative Sets)</p>
                        </div>
                     </div>
                     
                     {muscleGrowthData.length > 0 ? (
                        <div className="h-[250px] w-full font-num text-xs min-w-0" style={{ minHeight: 250, minWidth: 0 }}>
                           <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                              <BarChart data={muscleGrowthData} layout="vertical" margin={{top: 5, right: 30, left: 40, bottom: 5}}>
                                 <CartesianGrid strokeDasharray="3 3" stroke="#333" horizontal={false} />
                                 <XAxis type="number" hide />
                                 <YAxis 
                                    dataKey="name" 
                                    type="category" 
                                    width={80} 
                                    tick={{fill: '#fff', fontSize: 11, fontWeight: 500, fontFamily: 'Inter'}} 
                                    axisLine={false} 
                                    tickLine={false}
                                 />
                                 <Tooltip 
                                    cursor={{fill: '#ffffff10'}}
                                    contentStyle={{background: '#000', border: '1px solid #333', borderRadius: '12px', fontFamily: 'Inter Tight'}}
                                    itemStyle={{color: '#fff'}}
                                 />
                                 <Bar dataKey="totalSets" fill="#F97316" radius={[0, 4, 4, 0]} barSize={20} name="Total Sets" />
                              </BarChart>
                           </ResponsiveContainer>
                        </div>
                     ) : (
                        <div className="h-[150px] flex flex-col items-center justify-center border border-dashed border-[#333] rounded-xl">
                           <p className="text-[#666] text-sm font-body">No data yet. Complete exercises to see analysis.</p>
                        </div>
                     )}
                  </div>

                  {/* Regenerate Button */}
                  <div className="flex justify-center pt-6 pb-4">
                     <button 
                        onClick={handleRegeneratePlan} 
                        className="text-[10px] text-[#666] hover:text-red-400 hover:bg-red-500/10 px-4 py-2 rounded-lg transition-colors flex items-center gap-2 font-body"
                     >
                        <Trash2 size={12} /> Reset & Regenerate
                     </button>
                  </div>
               </div>
            )}
         </div>
      )}

      {/* --- HEALTH TAB --- */}
      {activeTab === 'health' && (
         <div className="animate-slide-up grid grid-cols-1 gap-6">
            
            {/* 1. Medication Tracker List */}
            <div className="bg-mono-card border border-mono-border rounded-[24px] p-6">
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-500/10 rounded-full flex items-center justify-center">
                    <Pill size={20} className="text-blue-500" />
                  </div>
                  <h2 className="text-lg font-bold font-display text-white">Medication Tracker</h2>
                </div>
                <button onClick={() => setShowMedForm(!showMedForm)} className="text-xs bg-[#1E1E1E] hover:bg-white/10 border border-[#333] px-3 py-1.5 rounded-lg text-white transition-colors font-body">
                  {showMedForm ? 'Close' : '+ Add'}
                </button>
              </div>

              {showMedForm && (
                <form onSubmit={handleAddMed} className="bg-[#121212] p-4 rounded-xl border border-[#333] mb-4 animate-fade-in flex flex-col md:flex-row gap-3 items-end">
                   <Input placeholder="Medication Name" value={medName} onChange={(e) => setMedName(e.target.value)} className="h-10 text-sm font-body"/>
                   <Input type="time" value={medTime} onChange={(e) => setMedTime(e.target.value)} className="h-10 text-sm w-full md:w-32 font-num" />
                   <Button type="submit" className="h-10 px-6 w-full md:w-auto text-sm font-body">Add</Button>
                </form>
              )}

              <div className="space-y-2">
                {medications.length === 0 && (
                  <div className="text-center py-6 text-[#666] text-xs border border-dashed border-[#333] rounded-xl font-body">
                     No medications tracked. Add one to start.
                  </div>
                )}
                {medications.map(med => {
                  const isTaken = (med.takenDates || []).includes(today);
                  return (
                    <div key={med.id} className="flex items-center justify-between p-4 bg-[#121212] border border-[#333] rounded-xl group">
                       <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isTaken ? 'bg-green-500/20 text-green-500' : 'bg-[#222] text-[#666]'}`}>
                             <Pill size={18} />
                          </div>
                          <div>
                             <p className={`font-bold text-sm font-body ${isTaken ? 'text-mono-text-secondary line-through' : 'text-white'}`}>{med.name}</p>
                             <div className="flex items-center gap-1 text-[10px] text-[#666] font-num">
                                <Clock size={10} />
                                {med.time}
                             </div>
                          </div>
                       </div>
                       <div className="flex items-center gap-2">
                          <button 
                             onClick={() => onToggleMedication(med.id, today)}
                             className={`px-4 py-2 rounded-lg text-xs font-bold transition-all font-body ${isTaken ? 'bg-green-500 text-black' : 'bg-[#222] text-white hover:bg-[#333] border border-[#333]'}`}
                          >
                             {isTaken ? 'Taken' : 'Mark Taken'}
                          </button>
                          <button onClick={() => onDeleteMedication(med.id)} className="p-2 text-[#444] hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100">
                             <Trash2 size={14} />
                          </button>
                       </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Weight Monitor (Input Only) */}
            <div className="bg-mono-card border border-mono-border rounded-[24px] p-6">
               <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                  <div className="flex items-center gap-4 w-full md:w-auto">
                     <div className="w-12 h-12 bg-purple-500/10 rounded-full flex items-center justify-center flex-shrink-0">
                        <Scale size={24} className="text-purple-500" />
                     </div>
                     <div>
                        <p className="text-xs text-[#666] font-bold font-body uppercase tracking-wider">Current Weight</p>
                        <div className="flex items-baseline gap-2">
                           <span className="text-4xl font-num font-bold text-white tracking-tighter">{latestWeight || '--'}</span>
                           <span className="text-sm font-body text-[#666]">kg</span>
                        </div>
                        {previousWeight > 0 && (
                           <div className={`text-[10px] font-bold font-num mt-1 ${weightDiff < 0 ? 'text-green-500' : weightDiff > 0 ? 'text-red-500' : 'text-[#888]'}`}>
                              {weightDiff > 0 ? '+' : ''}{weightDiff.toFixed(1)}kg <span className="font-normal font-body text-[#555]">since last log</span>
                           </div>
                        )}
                     </div>
                  </div>

                  <div className="flex gap-2 w-full md:w-auto flex-1 max-w-md justify-end">
                     <input 
                       type="number" 
                       placeholder="Log new weight..." 
                       value={weight} 
                       onChange={(e) => setWeight(e.target.value)} 
                       className="w-full bg-[#1A1A1A] border border-[#333] rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-purple-500 transition-colors font-num"
                     />
                     <button onClick={handleLogWeight} className="bg-white text-black px-6 py-3 rounded-xl text-sm font-bold font-body hover:bg-gray-200 transition-colors">
                        Log
                     </button>
                  </div>
               </div>
            </div>

            {/* 3. Split Charts: Weight History | Medication Adherence */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               
               {/* Chart Controls */}
               <div className="md:col-span-2 flex items-center justify-between bg-mono-card border border-mono-border rounded-xl p-2">
                   <button onClick={() => changeChartMonth(-1)} className="p-2 text-[#666] hover:text-white hover:bg-[#333] rounded-lg"><ChevronLeft size={16}/></button>
                   <span className="text-sm font-bold font-num text-white">{monthLabel}</span>
                   <button onClick={() => changeChartMonth(1)} className="p-2 text-[#666] hover:text-white hover:bg-[#333] rounded-lg"><ChevronRight size={16}/></button>
               </div>

               {/* A: Weight History */}
               <div className="bg-mono-card border border-mono-border rounded-[24px] p-6">
                  <div className="flex items-center gap-3 mb-6">
                     <TrendingUp size={18} className="text-purple-500" />
                     <h2 className="text-sm font-bold font-body text-white uppercase tracking-wider">Weight Trend</h2>
                  </div>
                  <div className="h-[220px] w-full font-num text-[10px] min-w-0" style={{ minHeight: 220, minWidth: 0 }}>
                     <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <AreaChart data={monthlyData}>
                           <defs>
                              <linearGradient id="colorWeight" x1="0" y1="0" x2="0" y2="1">
                                 <stop offset="5%" stopColor="#A855F7" stopOpacity={0.3}/>
                                 <stop offset="95%" stopColor="#A855F7" stopOpacity={0}/>
                              </linearGradient>
                           </defs>
                           <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                           <XAxis dataKey="day" tick={{fontSize: 10, fill: '#666', fontFamily: 'Inter Tight'}} axisLine={false} tickLine={false} />
                           <Tooltip contentStyle={{background: '#000', border: '1px solid #333', borderRadius: '12px', fontFamily: 'Inter Tight'}} itemStyle={{color: '#fff'}} />
                           <Area type="monotone" dataKey="weight" stroke="#A855F7" strokeWidth={2} fillOpacity={1} fill="url(#colorWeight)" connectNulls />
                        </AreaChart>
                     </ResponsiveContainer>
                  </div>
               </div>

               {/* B: Medication Adherence */}
               <div className="bg-mono-card border border-mono-border rounded-[24px] p-6">
                  <div className="flex items-center gap-3 mb-6">
                     <BarChart3 size={18} className="text-blue-500" />
                     <h2 className="text-sm font-bold font-body text-white uppercase tracking-wider">Medication Adherence</h2>
                  </div>
                  <div className="h-[220px] w-full font-num text-[10px] min-w-0" style={{ minHeight: 220, minWidth: 0 }}>
                     <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <BarChart data={monthlyData}>
                           <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                           <XAxis dataKey="day" tick={{fontSize: 10, fill: '#666', fontFamily: 'Inter Tight'}} axisLine={false} tickLine={false} />
                           <Tooltip 
                              cursor={{fill: '#ffffff10'}}
                              contentStyle={{background: '#000', border: '1px solid #333', borderRadius: '12px', fontFamily: 'Inter Tight'}} 
                              itemStyle={{color: '#fff'}}
                              formatter={(val: number) => [`${val.toFixed(0)}%`, 'Adherence']}
                           />
                           <Bar dataKey="medAdherence" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                        </BarChart>
                     </ResponsiveContainer>
                  </div>
               </div>

            </div>

         </div>
      )}
    </div>
  );
};
