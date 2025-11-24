import React, { useState, useEffect, useMemo } from 'react';
import { 
  Brain, Calendar, ChevronLeft, ChevronRight, 
  Zap, Activity, Moon, Award,
  RefreshCw, Sparkles, Settings
} from 'lucide-react';
import { 
  ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine
} from 'recharts';
import { Habit, ReflectionEntry, FocusLog, Task, VisualizationLog, WorkoutLog } from '../types';
import { generateMonthlyReport } from '../services/geminiService';

interface InsightsPageProps {
  habits: Habit[];
  sleepRecords: Record<string, number>;
  reflections: Record<string, ReflectionEntry>;
  focusLogs: FocusLog[];
  visualizationLogs: VisualizationLog[];
  tasks: Task[];
  workoutLogs: WorkoutLog[];
  onSettingsClick?: () => void;
}

// --- HELPER FUNCTIONS ---
const getMonthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const getMonthName = (date: Date) => date.toLocaleString('default', { month: 'long', year: 'numeric' });

export const InsightsPage: React.FC<InsightsPageProps> = ({ 
  habits, sleepRecords, reflections, focusLogs, visualizationLogs, tasks, workoutLogs, onSettingsClick
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [typedReport, setTypedReport] = useState("");

  // --- 1. AGGREGATE DATA ---
  const monthData = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthKey = getMonthKey(currentDate);
    const todayDay = new Date().getDate();

    // Filters
    const isInMonth = (isoDate: string) => isoDate && isoDate.startsWith(monthKey);

    // A. Habits
    let totalHabitSlots = habits.length * daysInMonth;
    let completedHabits = 0;
    habits.forEach(h => {
      const dates = h.completedDates || []; // Safeguard array access
      completedHabits += dates.filter(isInMonth).length;
    });
    const habitConsistency = totalHabitSlots > 0 ? (completedHabits / totalHabitSlots) * 100 : 0;

    // B. Sleep
    const monthlySleep = Object.entries(sleepRecords)
      .filter(([date]) => isInMonth(date))
      .map(([, hours]) => hours as number);
    const avgSleep = monthlySleep.length ? monthlySleep.reduce((a, b) => a + b, 0) / monthlySleep.length : 0;

    // C. Reflection (Energy/Diet)
    const monthlyReflections = (Object.values(reflections) as ReflectionEntry[]).filter(r => isInMonth(r.date));
    const avgEnergy = monthlyReflections.length 
      ? monthlyReflections.reduce((a, r) => a + (r.energyRating || 0), 0) / monthlyReflections.length 
      : 0;
    const avgDiet = monthlyReflections.length 
      ? monthlyReflections.reduce((a, r) => a + (r.dietRating || 0), 0) / monthlyReflections.length 
      : 0;

    // D. Mental Work (Focus + Visualization)
    const monthlyFocus = focusLogs.filter(f => isInMonth(f.date));
    const focusMinutes = monthlyFocus.reduce((a, f) => a + (f.durationMinutes || 0), 0);
    
    const monthlyVis = visualizationLogs.filter(v => isInMonth(v.date));
    const visMinutes = monthlyVis.reduce((a, v) => a + (v.durationMinutes || 0), 0);
    
    const totalMentalMinutes = focusMinutes + visMinutes;
    
    // E. Movement (Workouts)
    const monthlyWorkouts = workoutLogs.filter(w => isInMonth(w.date));
    const workoutCount = monthlyWorkouts.length;
    // Target: 3 times a week = ~12 times a month
    const workoutScore = Math.min((workoutCount / 12) * 100, 100);

    // E. Tasks
    const monthlyTasks = tasks.filter(t => isInMonth(t.date));
    const completedTasks = monthlyTasks.filter(t => t.isCompleted).length;

    // --- LIFE SYNC ALGORITHM ---
    // 1. Consistency (30%)
    const scoreConsistency = habitConsistency; 
    // 2. Recovery (25%) - Target 8h
    const scoreRecovery = Math.min((avgSleep / 8) * 100, 100);
    // 3. Mental (20%) - Target 45m/day avg
    const scoreMental = Math.min((totalMentalMinutes / (daysInMonth * 45)) * 100, 100);
    // 4. Vitality (25%) - Mix of Energy, Diet, and Movement
    const scoreVitality = ((avgEnergy * 10) + (avgDiet * 10) + workoutScore) / 3;

    const lifeSyncScore = Math.round(
      (scoreConsistency * 0.30) + 
      (scoreRecovery * 0.25) + 
      (scoreMental * 0.20) + 
      (scoreVitality * 0.25)
    );

    // --- DATA CONFIDENCE ---
    const daysWithData = new Set([
      ...Object.keys(sleepRecords).filter(isInMonth),
      ...monthlyReflections.map(r => r.date),
      ...monthlyFocus.map(f => f.date),
      ...monthlyVis.map(v => v.date),
      ...monthlyWorkouts.map(w => w.date)
    ]).size;
    
    const maxDays = year === new Date().getFullYear() && month === new Date().getMonth() ? todayDay : daysInMonth;
    const dataConfidence = Math.min(Math.round((daysWithData / maxDays) * 100), 100);

    // --- CHART DATA GENERATION ---
    const dailyData = Array.from({ length: daysInMonth }, (_, i) => {
      const d = i + 1;
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const fMin = focusLogs.find(f => f.date === dateStr)?.durationMinutes || 0;
      const vMin = visualizationLogs.find(v => v.date === dateStr)?.durationMinutes || 0;
      
      return {
        day: d,
        sleep: sleepRecords[dateStr] || 0,
        energy: reflections[dateStr]?.energyRating || 0,
        mental: (fMin + vMin) / 60 // hours
      };
    });

    return {
      habitConsistency,
      avgSleep,
      avgEnergy,
      avgDiet,
      totalMentalMinutes,
      workoutCount,
      completedTasks,
      lifeSyncScore,
      dataConfidence,
      dailyData,
      radarData: [
        { subject: 'Habits', A: habitConsistency, fullMark: 100 },
        { subject: 'Sleep', A: Math.min((avgSleep/8)*100, 100), fullMark: 100 },
        { subject: 'Mental', A: scoreMental, fullMark: 100 },
        { subject: 'Wellness', A: workoutScore, fullMark: 100 },
        { subject: 'Vitality', A: ((avgEnergy+avgDiet)/20)*100, fullMark: 100 },
      ]
    };
  }, [currentDate, habits, sleepRecords, reflections, focusLogs, visualizationLogs, tasks, workoutLogs]);

  // --- AI REPORT HANDLER ---
  const handleGenerateReport = async () => {
    setIsGenerating(true);
    setTypedReport("");
    setAiReport(null);
    
    const statsPayload = {
      month: getMonthName(currentDate),
      score: monthData.lifeSyncScore,
      metrics: {
        habitConsistency: monthData.habitConsistency.toFixed(1) + '%',
        avgSleep: monthData.avgSleep.toFixed(1) + 'h',
        avgEnergy: monthData.avgEnergy.toFixed(1) + '/10',
        mentalMinutes: monthData.totalMentalMinutes,
        workouts: monthData.workoutCount,
        tasksDone: monthData.completedTasks
      },
      confidence: monthData.dataConfidence
    };

    const text = await generateMonthlyReport(statsPayload);
    setAiReport(text);
    setIsGenerating(false);
  };

  // Typewriter Effect
  useEffect(() => {
    if (aiReport) {
      let i = 0;
      const timer = setInterval(() => {
        setTypedReport(aiReport.slice(0, i));
        i++;
        if (i > aiReport.length) clearInterval(timer);
      }, 15);
      return () => clearInterval(timer);
    }
  }, [aiReport]);

  // Metric Card Helper
  const MetricCard = ({ label, val, icon: Icon, sub, color, isEmpty }: any) => (
    <div className={`bg-mono-card border border-mono-border rounded-[20px] p-3 md:p-5 flex flex-col justify-between hover:bg-white/5 transition-colors group relative overflow-hidden w-full ${isEmpty ? 'opacity-80' : ''}`}>
       <div className="flex justify-between items-start z-10">
          <span className="text-[10px] md:text-xs font-bold font-body uppercase tracking-widest text-mono-text-tertiary">{label}</span>
          <Icon size={16} className={`${color} opacity-50 group-hover:opacity-100 transition-opacity`} />
       </div>
       <div className="z-10 mt-2 md:mt-4">
          {isEmpty ? (
             <div className="flex flex-col gap-1">
                <span className="text-[10px] md:text-xs text-mono-text-tertiary italic">No data yet</span>
                <span className="text-[10px] text-white border-b border-dashed border-white/30 w-fit cursor-pointer hover:text-blue-400 hover:border-blue-400">Log</span>
             </div>
          ) : (
            <>
               <div className={`text-2xl md:text-3xl font-bold font-num ${color} mb-0.5`}>{val}</div>
               <div className="text-[10px] md:text-xs text-mono-text-secondary truncate font-body">{sub}</div>
            </>
          )}
       </div>
       <div className="absolute -bottom-4 -right-4 opacity-5 pointer-events-none">
          <Icon size={60} />
       </div>
    </div>
  );

  return (
    <div className="animate-fade-in space-y-4 md:space-y-6 pb-20 w-full overflow-x-hidden px-4 py-6 md:p-0">
      
      {/* TOP BAR: Title & Nav */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
         <div className="flex w-full md:w-auto justify-between items-center">
            <div>
               <h1 className="text-2xl md:text-3xl font-display font-bold">
                  Insights
               </h1>
            </div>
            {/* Settings Button */}
            <button 
               onClick={onSettingsClick}
               className="md:hidden p-2 text-[#666] hover:text-white transition-colors bg-[#1E1E1E] rounded-full border border-[#333] hover:bg-[#333]"
            >
               <Settings size={20} />
            </button>
         </div>
         <div className="flex items-center gap-4 bg-mono-card border border-mono-border rounded-xl p-1 shadow-sm w-full md:w-auto justify-between md:justify-start">
            <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))} className="p-2 hover:bg-white/10 rounded-lg text-mono-text-secondary hover:text-white transition-colors"><ChevronLeft size={18}/></button>
            <span className="font-num font-bold w-32 text-center text-sm">{getMonthName(currentDate)}</span>
            <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))} className="p-2 hover:bg-white/10 rounded-lg text-mono-text-secondary hover:text-white transition-colors"><ChevronRight size={18}/></button>
         </div>
      </div>

      {/* 2. MIDDLE ROW: SPLIT LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-6 w-full">
         
         {/* LEFT: LIFE SYNC GAUGE */}
         <div className="w-full bg-mono-card border border-mono-border rounded-[24px] p-6 flex flex-col items-center justify-center relative overflow-hidden min-h-[240px] md:min-h-[300px] text-center">
            <div className="absolute top-5 left-1/2 -translate-x-1/2 md:left-5 md:translate-x-0 flex items-center gap-2 z-20">
               <Activity size={16} className="text-mono-text-tertiary"/>
               <span className="text-[10px] md:text-xs font-bold uppercase tracking-widest text-mono-text-secondary font-body">Life Sync Score</span>
            </div>
            
            {/* Gauge Visualization */}
            <div className="relative w-40 h-40 md:w-48 md:h-48 flex items-center justify-center mt-6 md:mt-4 z-10 mx-auto">
               <svg className="w-full h-full transform -rotate-90">
                  {/* Background Track */}
                  <circle cx="50%" cy="50%" r="36%" stroke="#1A1A1A" strokeWidth="12" fill="transparent" />
                  {/* Value Track */}
                  <circle 
                    cx="50%" cy="50%" r="36%" 
                    stroke={monthData.lifeSyncScore > 75 ? '#34D399' : monthData.lifeSyncScore > 40 ? '#FBBF24' : '#F43F5E'} 
                    strokeWidth="12" 
                    fill="transparent"
                    strokeDasharray={552} 
                    strokeDashoffset={552 - (552 * monthData.lifeSyncScore) / 100}
                    strokeLinecap="round"
                    className="transition-all duration-1000 ease-out drop-shadow-[0_0_10px_rgba(0,0,0,0.5)]"
                  />
               </svg>
               <div className="absolute flex flex-col items-center top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                  <span className="text-5xl md:text-6xl font-bold font-num tracking-tighter text-white">{monthData.lifeSyncScore}</span>
                  <span className="text-[10px] md:text-xs text-mono-text-tertiary mt-1 font-body">/ 100</span>
               </div>
            </div>

            {/* Score Context */}
            <div className={`mt-4 text-[10px] md:text-xs font-medium px-3 py-1 rounded-full border font-body ${
               monthData.lifeSyncScore > 75 ? 'bg-green-500/10 border-green-500/20 text-green-400' : 
               monthData.lifeSyncScore > 40 ? 'bg-yellow-500/10 border-yellow-500/20 text-yellow-400' : 
               'bg-red-500/10 border-red-500/20 text-red-400'
            }`}>
               {monthData.lifeSyncScore > 75 ? 'Optimal State' : monthData.lifeSyncScore > 40 ? 'Calibration Needed' : 'Critical Condition'}
            </div>
         </div>

         {/* RIGHT: 2x2 METRICS GRID */}
         <div className="w-full lg:col-span-2 grid grid-cols-2 gap-3 md:gap-4">
            <MetricCard 
               label="Consistency" 
               val={`${Math.round(monthData.habitConsistency)}%`} 
               isEmpty={monthData.habitConsistency === 0}
               icon={Calendar} 
               sub="Habit Rate" 
               color="text-white" 
            />
            <MetricCard 
               label="Recovery" 
               val={`${monthData.avgSleep.toFixed(1)}h`} 
               isEmpty={monthData.avgSleep === 0}
               icon={Moon} 
               sub="Avg Sleep" 
               color="text-blue-400" 
            />
            <MetricCard 
               label="Mental Work" 
               val={`${monthData.totalMentalMinutes}m`} 
               isEmpty={monthData.totalMentalMinutes === 0}
               icon={Brain} 
               sub="Focus + Vis" 
               color="text-purple-400" 
            />
            <MetricCard 
               label="Movement" 
               val={`${monthData.workoutCount}`} 
               isEmpty={monthData.workoutCount === 0}
               icon={Activity} 
               sub="Sessions" 
               color="text-green-400" 
            />
         </div>
      </div>

      {/* 3. BOTTOM ROW: RADAR ONLY */}
      <div className="grid grid-cols-1 gap-6 w-full">
         
         {/* BALANCE MATRIX */}
         <div className="bg-mono-card border border-mono-border rounded-[24px] p-4 md:p-6 flex flex-col w-full overflow-hidden">
            <div className="flex justify-between items-center mb-2">
               <h3 className="text-[10px] md:text-sm font-bold uppercase tracking-widest text-mono-text-secondary font-body">Balance Matrix</h3>
               <div className="text-[10px] text-mono-text-tertiary flex items-center gap-1 font-body">
                  <div className="w-2 h-2 bg-white/20 rounded-full" /> Target
                  <div className="w-2 h-2 bg-white rounded-full ml-2" /> Actual
               </div>
            </div>
            <div className="flex-1 w-full h-[250px] md:h-[300px] font-body text-xs min-w-0" style={{ minHeight: 250, minWidth: 0 }}>
               <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <RadarChart cx="50%" cy="50%" outerRadius="65%" data={monthData.radarData}>
                     <PolarGrid stroke="#333" />
                     <PolarAngleAxis dataKey="subject" tick={{ fill: '#888', fontSize: 10, fontWeight: 'bold' }} />
                     <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                     <Radar name="Performance" dataKey="A" stroke="#fff" strokeWidth={2} fill="#fff" fillOpacity={0.1} />
                     <Tooltip 
                        contentStyle={{ backgroundColor: '#121212', borderColor: '#333', borderRadius: '12px', color: '#fff' }}
                        itemStyle={{ color: '#fff' }}
                     />
                  </RadarChart>
               </ResponsiveContainer>
            </div>
         </div>
      </div>

      {/* 4. FOOTER: TREND CHART */}
      <div className="bg-mono-card border border-mono-border rounded-[24px] p-4 md:p-6 w-full overflow-hidden">
         <div className="flex justify-between items-center mb-4 md:mb-6">
             <h3 className="text-[10px] md:text-sm font-bold uppercase tracking-widest text-mono-text-secondary font-body">Recovery vs. Vitality Trend</h3>
             <div className="flex items-center gap-4 text-[9px] md:text-[10px] font-bold font-body">
                <div className="flex items-center gap-1"><div className="w-2 h-2 md:w-3 md:h-3 bg-blue-500/50 rounded-sm"/> SLEEP</div>
                <div className="flex items-center gap-1"><div className="w-2 h-1 md:w-3 md:h-1 bg-yellow-400 rounded-full"/> ENERGY</div>
             </div>
         </div>
         <div className="h-[220px] md:h-[300px] w-full font-num text-[10px] min-w-0" style={{ minHeight: 220, minWidth: 0 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
               <ComposedChart data={monthData.dailyData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: '#444', fontSize: 10, fontFamily: 'Inter Tight' }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="left" orientation="left" stroke="#888" domain={[0, 12]} tick={{ fill: '#444', fontSize: 10 }} hide />
                  <YAxis yAxisId="right" orientation="right" stroke="#FBBF24" domain={[0, 10]} tick={{ fill: '#444', fontSize: 10 }} hide />
                  <Tooltip 
                     contentStyle={{ backgroundColor: '#121212', border: '1px solid #333', borderRadius: '12px', fontFamily: 'Inter Tight' }}
                     labelStyle={{ color: '#888', marginBottom: '0.5rem' }}
                  />
                  <Bar yAxisId="left" dataKey="sleep" fill="#3B82F6" fillOpacity={0.2} barSize={12} radius={[4, 4, 0, 0]} name="Sleep (h)" />
                  <Line yAxisId="right" type="monotone" dataKey="energy" stroke="#FBBF24" strokeWidth={2} dot={{ r: 2, fill: '#FBBF24' }} name="Energy (1-10)" />
                  <ReferenceLine yAxisId="left" y={8} stroke="#333" strokeDasharray="3 3" />
               </ComposedChart>
            </ResponsiveContainer>
         </div>
      </div>

      {/* 1. AI HERO SECTION (Moved to Bottom) */}
      <div className="w-full bg-gradient-to-br from-[#1A1A1A] to-mono-card border border-mono-border rounded-[24px] p-1 shadow-2xl relative overflow-hidden group">
         <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 opacity-50" />
         
         <div className="bg-[#121212]/50 backdrop-blur-sm rounded-[20px] p-4 md:p-6 min-h-[160px] flex flex-col relative z-10">
            {!typedReport && !isGenerating ? (
               <div className="flex flex-col items-center justify-center h-full py-4 gap-3">
                  <div className="w-10 h-10 md:w-12 md:h-12 bg-white rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(255,255,255,0.2)] animate-pulse">
                     <Sparkles size={20} className="text-black" />
                  </div>
                  <div className="text-center">
                     <h3 className="text-white font-bold text-sm md:text-lg font-display">Executive Briefing Available</h3>
                     <p className="text-mono-text-tertiary text-xs md:text-sm mb-3 max-w-md mx-auto font-body">Generate a high-level AI analysis of your monthly performance.</p>
                     <button 
                        onClick={handleGenerateReport}
                        className="bg-white text-black px-5 py-2 rounded-xl font-bold text-xs md:text-sm hover:scale-105 transition-transform flex items-center gap-2 mx-auto font-body"
                     >
                        <Zap size={12} fill="currentColor"/> Generate Report
                     </button>
                  </div>
               </div>
            ) : (
               <div className="flex flex-col h-full">
                  <div className="flex justify-between items-start mb-3 border-b border-white/10 pb-3">
                     <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                           <Award size={16} className="text-white" />
                        </div>
                        <div>
                           <h3 className="font-bold text-white text-sm font-display">Monthly Summary</h3>
                           <p className="text-[10px] text-mono-text-tertiary uppercase tracking-wider font-body">AI-Powered Analysis</p>
                        </div>
                     </div>
                     {isGenerating && (
                        <div className="flex items-center gap-2 text-[10px] text-mono-text-secondary font-body">
                           <RefreshCw size={12} className="animate-spin"/> Processing...
                        </div>
                     )}
                  </div>
                  
                  <div className="flex-1 font-body text-xs md:text-sm leading-relaxed text-mono-text-secondary whitespace-pre-wrap">
                     {typedReport}
                     <span className="inline-block w-2 h-4 bg-blue-500 ml-1 animate-pulse align-middle"/>
                  </div>
               </div>
            )}
         </div>
      </div>
    </div>
  );
};