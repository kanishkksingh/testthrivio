
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  BookOpen, Battery, Utensils, Smartphone, 
  DollarSign, Save, Lock, ChevronLeft, ChevronRight,
  Eye, Brain, IndianRupee, Flame, Edit2, CheckCircle,
  Copy, RotateCcw, ChevronDown, ChevronUp, Calendar, AlertCircle
} from 'lucide-react';
import { ReflectionEntry, VisualizationLog } from '../types';

interface ReflectionPageProps {
  userId: string;
  region?: 'USA' | 'India';
  visualizationLogs: VisualizationLog[];
  onLogVisualization: (minutes: number) => void;
  reflections: Record<string, ReflectionEntry>;
  onSaveReflection: (entry: ReflectionEntry) => void;
}

// --- SUB-COMPONENT: VERBATIM TEXT BLOCK ---
const VerbatimBlock: React.FC<{
  label: string;
  text: string;
  onEdit?: () => void;
  isEditable?: boolean;
}> = ({ label, text, onEdit, isEditable }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showToggle, setShowToggle] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (textRef.current) {
      // Check if text exceeds a certain height (approx 6 lines)
      setShowToggle(textRef.current.scrollHeight > 150);
    }
  }, [text]);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    // Could add toast here
  };

  if (!text) return null;

  return (
    <div className="bg-[#121212] border border-[#2A2A2A] rounded-xl p-4 md:p-5 relative group transition-all hover:border-[#444]">
      <div className="flex justify-between items-start mb-3">
        <h4 className="text-xs font-bold text-[#666] uppercase tracking-wider font-body">{label}</h4>
        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            onClick={handleCopy}
            className="p-1.5 hover:bg-[#222] rounded-lg text-[#666] hover:text-white transition-colors"
            title="Copy to clipboard"
          >
            <Copy size={14} />
          </button>
          {isEditable && onEdit && (
            <button 
              onClick={onEdit}
              className="p-1.5 hover:bg-[#222] rounded-lg text-[#666] hover:text-white transition-colors"
              title="Edit"
            >
              <Edit2 size={14} />
            </button>
          )}
        </div>
      </div>
      
      <div 
        ref={textRef}
        className={`
          font-body text-base md:text-lg text-white whitespace-pre-wrap leading-relaxed
          ${!isExpanded ? 'max-h-[150px] overflow-hidden mask-linear-fade' : ''}
        `}
      >
        {text}
      </div>

      {showToggle && (
        <button 
          onClick={() => setIsExpanded(!isExpanded)}
          className="mt-2 text-[10px] uppercase font-bold text-[#666] hover:text-white flex items-center gap-1 transition-colors"
        >
          {isExpanded ? (
            <><ChevronUp size={12} /> Show Less</>
          ) : (
            <><ChevronDown size={12} /> Show More</>
          )}
        </button>
      )}
    </div>
  );
};

export const ReflectionPage: React.FC<ReflectionPageProps> = ({ 
  userId,
  region = 'USA', 
  visualizationLogs,
  onLogVisualization,
  reflections,
  onSaveReflection
}) => {
  const [activeTab, setActiveTab] = useState<'reflection' | 'visualization'>('reflection');
  const [date, setDate] = useState(new Date());
  
  // State
  const [entry, setEntry] = useState<ReflectionEntry>(() => createEmptyEntry(new Date().toISOString().split('T')[0]));
  const [isSaving, setIsSaving] = useState(false);
  const [viewMode, setViewMode] = useState<'summary' | 'edit'>('edit');
  const [showMidnightToast, setShowMidnightToast] = useState(false);

  // Visualization State
  const [script, setScript] = useState(() => localStorage.getItem('visualization_script') || "I am calm, focused, and relentlessly moving towards my goals. Challenges are merely data points for adjustment, not signals to stop.");
  const [isEditingScript, setIsEditingScript] = useState(false);

  // --- HELPERS ---
  function createEmptyEntry(dateStr: string): ReflectionEntry {
    return {
      date: dateStr,
      dailyIntention: '',
      badHabit: '',
      badHabitReminder: false,
      screenTime: 0,
      dietRating: 5,
      energyRating: 5,
      moneySpent: 0,
      moneySaved: 0,
      notes: '',
      isPrivate: false
    };
  }

  const dateStr = date.toISOString().split('T')[0];
  const todayStr = new Date().toISOString().split('T')[0];
  const isToday = dateStr === todayStr;

  // --- LOAD DATA & DRAFTS ---
  useEffect(() => {
    // 1. Try to load confirmed data from Firestore props
    if (reflections[dateStr]) {
       setEntry(reflections[dateStr]);
       // If we have substantial text, default to summary view
       if (reflections[dateStr].dailyIntention || reflections[dateStr].badHabit) {
         setViewMode('summary');
       } else {
         setViewMode('edit');
       }
    } else {
       // 2. No Firestore data? Check local draft if today
       if (isToday) {
         const draft = localStorage.getItem(`reflection_draft_${userId}_${dateStr}`);
         if (draft) {
           try {
             const parsed = JSON.parse(draft);
             setEntry({ ...createEmptyEntry(dateStr), ...parsed });
             setViewMode('edit'); // Draft implies unfinished work
           } catch (e) {
             setEntry(createEmptyEntry(dateStr));
             setViewMode('edit');
           }
         } else {
           setEntry(createEmptyEntry(dateStr));
           setViewMode('edit');
         }
       } else {
         setEntry(createEmptyEntry(dateStr));
         setViewMode('edit');
       }
    }
  }, [dateStr, reflections, isToday, userId]);

  // --- MIDNIGHT CHECKER ---
  useEffect(() => {
    const checkMidnight = () => {
       const nowStr = new Date().toISOString().split('T')[0];
       if (nowStr !== todayStr) {
          // Date changed while app was open
          setDate(new Date()); // Update local date to new today
          setShowMidnightToast(true);
          setTimeout(() => setShowMidnightToast(false), 8000);
       }
    };
    
    const interval = setInterval(checkMidnight, 60000); // Check every minute
    document.addEventListener('visibilitychange', checkMidnight);
    
    return () => {
       clearInterval(interval);
       document.removeEventListener('visibilitychange', checkMidnight);
    };
  }, [todayStr]);

  // --- AUTO-SAVE DRAFT ---
  useEffect(() => {
    if (isToday && viewMode === 'edit') {
       const timer = setTimeout(() => {
          localStorage.setItem(`reflection_draft_${userId}_${dateStr}`, JSON.stringify(entry));
       }, 2000); // Debounce 2s
       return () => clearTimeout(timer);
    }
  }, [entry, isToday, viewMode, userId, dateStr]);

  // Save Script Persistence
  useEffect(() => {
    localStorage.setItem('visualization_script', script);
  }, [script]);

  const handleSaveReflection = async () => {
    setIsSaving(true);
    
    // Save to Parent/Firestore
    onSaveReflection(entry);
    
    // Clear draft as we have "published"
    localStorage.removeItem(`reflection_draft_${userId}_${dateStr}`);
    
    // Show Summary
    setViewMode('summary');
    setTimeout(() => setIsSaving(false), 500);
  };

  const handleRestore = () => {
    if (confirm("Copy this text to today's entry? This will overwrite today's current unsaved draft.")) {
      const restoredEntry = {
        ...entry,
        date: todayStr, // Move to today
        screenTime: 0, // Reset metrics
        dietRating: 5,
        energyRating: 5,
        moneySpent: 0,
        moneySaved: 0,
      };
      // Switch to today
      setDate(new Date());
      setEntry(restoredEntry);
      setViewMode('edit');
    }
  };

  const changeDate = (offset: number) => {
    const newDate = new Date(date);
    newDate.setDate(newDate.getDate() + offset);
    
    // Prevent going to future
    if (newDate > new Date()) return;
    
    setDate(newDate);
  };

  // Streak Calculation
  const streak = useMemo(() => {
    if (visualizationLogs.length === 0) return 0;
    const uniqueDates = Array.from(new Set(visualizationLogs.map(l => l.date))) as string[];
    const dates = uniqueDates.sort((a: string, b: string) => new Date(b).getTime() - new Date(a).getTime());
    if (dates.length === 0) return 0;

    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    
    if (dates[0] !== today && dates[0] !== yesterday) return 0;

    let count = 1;
    for (let i = 0; i < dates.length - 1; i++) {
      const curr = new Date(dates[i]);
      const next = new Date(dates[i+1]);
      const diffTime = Math.abs(curr.getTime() - next.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
      if (diffDays === 1) count++; else break;
    }
    return count;
  }, [visualizationLogs]);

  const completedToday = useMemo(() => {
    return visualizationLogs.some(l => l.date === todayStr);
  }, [visualizationLogs, todayStr]);

  const RatingSlider = ({ value, onChange, icon: Icon, label }: any) => (
    <div className="bg-[#1E1E1E] border border-[#333] p-5 rounded-2xl">
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2">
          <Icon size={18} className="text-[#E0E0E0]" />
          <span className="text-sm font-bold font-body text-white">{label}</span>
        </div>
        <span className="text-2xl font-num font-bold text-white">{value}<span className="text-xs text-[#666] ml-1 font-body">/10</span></span>
      </div>
      <input 
        type="range" min="1" max="10" value={value}
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="w-full h-2 bg-[#333] rounded-lg appearance-none cursor-pointer accent-white"
        disabled={!isToday && viewMode === 'summary'} // Read only if viewing past
      />
    </div>
  );

  const CurrencyIcon = region === 'India' ? IndianRupee : DollarSign;
  const currencySymbol = region === 'India' ? '₹' : '$';

  return (
    <div className="animate-fade-in pb-40 max-w-3xl mx-auto">
      
      {/* MIDNIGHT TOAST */}
      {showMidnightToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-blue-600 text-white px-6 py-4 rounded-xl shadow-2xl flex items-center gap-4 animate-slide-up w-[90%] max-w-md">
           <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
              <Calendar size={20} />
           </div>
           <div className="flex-1">
              <h4 className="font-bold font-display">It's a new day!</h4>
              <p className="text-xs opacity-90 font-body">Your focus and bad habit inputs have reset.</p>
           </div>
           <button onClick={() => changeDate(-1)} className="text-xs underline font-bold whitespace-nowrap">View Yesterday</button>
        </div>
      )}

      {/* TAB SWITCHER */}
      <div className="flex p-1 bg-[#1E1E1E] border border-[#333] rounded-xl mb-8">
        <button
          onClick={() => setActiveTab('reflection')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all duration-300 font-display ${
            activeTab === 'reflection' 
              ? 'bg-[#333] text-white shadow-sm' 
              : 'text-[#666] hover:text-[#999]'
          }`}
        >
          <BookOpen size={16} />
          Reflection
        </button>
        <button
          onClick={() => setActiveTab('visualization')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all duration-300 font-display ${
            activeTab === 'visualization' 
              ? 'bg-[#333] text-white shadow-sm' 
              : 'text-[#666] hover:text-[#999]'
          }`}
        >
          <Eye size={16} />
          Visualization
        </button>
      </div>

      {/* --- REFLECTION HEADER & DATE NAV --- */}
      {activeTab === 'reflection' && (
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
               <Brain size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold font-display text-white">Daily Reflection</h1>
              <p className="text-xs text-[#888] font-body">Log your progress and mindset</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 bg-[#1E1E1E] border border-[#333] rounded-full p-1">
            <button onClick={() => changeDate(-1)} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#333] text-[#888] hover:text-white transition-colors">
              <ChevronLeft size={16} />
            </button>
            <span className={`text-xs font-num font-bold px-2 ${isToday ? 'text-white' : 'text-blue-400'}`}>
              {isToday ? 'Today' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
            <button 
              onClick={() => changeDate(1)} 
              disabled={isToday}
              className={`w-8 h-8 flex items-center justify-center rounded-full transition-colors ${isToday ? 'text-[#333] cursor-not-allowed' : 'hover:bg-[#333] text-[#888] hover:text-white'}`}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* --- VISUALIZATION HEADER --- */}
      {activeTab === 'visualization' && (
         <div className="flex items-center justify-between mb-8 animate-fade-in">
            <div className="flex items-center gap-4">
               <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                  <Eye size={20} className="text-white" />
               </div>
               <div>
                  <h1 className="text-2xl font-bold font-display text-white">Visualization</h1>
                  <p className="text-xs text-[#888] font-body">Shape your reality</p>
               </div>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-[#1E1E1E] border border-[#333] rounded-full">
               <Flame size={16} className={streak > 0 ? "text-orange-500 fill-orange-500" : "text-[#444]"} />
               <span className="text-sm font-bold font-num text-white">{streak}</span>
               <span className="text-xs text-[#666] uppercase font-bold font-body">Day Streak</span>
            </div>
         </div>
      )}

      {/* --- REFLECTION CONTENT --- */}
      {activeTab === 'reflection' && (
        <div className="space-y-6 animate-slide-up">
          
          {/* 1. TODAY SUMMARY CARD (If data exists) */}
          {(viewMode === 'summary' && (entry.dailyIntention || entry.badHabit)) && (
             <div className="bg-[#1E1E1E] border border-[#333] rounded-[24px] p-6 shadow-2xl relative overflow-hidden">
                <div className="flex justify-between items-center mb-6 border-b border-[#333] pb-4">
                   <div className="flex items-center gap-2">
                      {isToday ? (
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                      ) : (
                        <div className="w-2 h-2 rounded-full bg-blue-500" />
                      )}
                      <h3 className="text-sm font-bold font-display text-white uppercase tracking-wider">
                         {isToday ? "Today's Summary" : "Archived Entry"}
                      </h3>
                   </div>
                   
                   {!isToday ? (
                     <button 
                       onClick={handleRestore}
                       className="text-xs flex items-center gap-1.5 text-blue-400 hover:text-blue-300 font-bold bg-blue-500/10 px-3 py-1.5 rounded-lg border border-blue-500/20 transition-colors"
                     >
                        <RotateCcw size={14} /> Restore to Today
                     </button>
                   ) : (
                     <button 
                       onClick={() => setViewMode('edit')}
                       className="text-xs flex items-center gap-1.5 text-[#888] hover:text-white font-bold bg-[#121212] px-3 py-1.5 rounded-lg border border-[#333] hover:border-[#666] transition-colors"
                     >
                        <Edit2 size={14} /> Edit Summary
                     </button>
                   )}
                </div>

                <div className="space-y-6">
                   {entry.dailyIntention && (
                      <VerbatimBlock 
                        label="Main Focus" 
                        text={entry.dailyIntention} 
                        isEditable={isToday}
                        onEdit={() => setViewMode('edit')}
                      />
                   )}
                   {entry.badHabit && (
                      <VerbatimBlock 
                        label="Today's Bad Habit" 
                        text={entry.badHabit} 
                        isEditable={isToday}
                        onEdit={() => setViewMode('edit')}
                      />
                   )}
                </div>

                {!isToday && (
                  <div className="absolute bottom-3 right-4 flex items-center gap-1 text-[10px] text-[#444] font-body">
                    <Lock size={10} /> Read-only mode
                  </div>
                )}
             </div>
          )}

          {/* 2. EDIT FORM (If Today & Edit Mode) OR (No Data Yet) */}
          {(viewMode === 'edit' && isToday) && (
             <div className="space-y-6 animate-fade-in">
                {/* Daily Intention */}
                <div className="bg-[#1E1E1E] border border-[#333] p-6 rounded-[24px]">
                  <label className="text-xs font-bold font-body text-[#666] uppercase tracking-wider mb-3 block">What is your main focus today?</label>
                  <textarea 
                    value={entry.dailyIntention}
                    onChange={(e) => setEntry({...entry, dailyIntention: e.target.value})}
                    className="w-full bg-[#121212] border border-[#333] rounded-xl p-4 text-white placeholder-[#444] focus:border-white outline-none transition-colors font-body text-base min-h-[120px] resize-y"
                    placeholder="Enter verbatim text here (line breaks preserved)..."
                  />
                  
                  <div className="flex flex-wrap gap-2 mt-4">
                    {["Focus Deeply", "Be Kind", "Finish Project", "Rest"].map(tag => (
                      <button 
                        key={tag}
                        onClick={() => setEntry({...entry, dailyIntention: tag})}
                        className="px-3 py-1.5 bg-[#121212] border border-[#333] rounded-lg text-[10px] text-[#888] hover:text-white hover:border-[#666] transition-colors font-body"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bad Habit Breaker */}
                <div className="bg-[#1E1E1E] border border-[#333] p-6 rounded-[24px]">
                  <div className="flex justify-between items-start mb-4">
                    <label className="text-xs font-bold font-body text-[#666] uppercase tracking-wider">Today's Bad Habit</label>
                    <button 
                      onClick={() => setEntry({...entry, badHabitReminder: !entry.badHabitReminder})}
                      className={`text-xs px-2 py-1 rounded border transition-colors font-body ${entry.badHabitReminder ? 'border-yellow-500 text-yellow-500 bg-yellow-500/10' : 'border-[#333] text-[#444]'}`}
                    >
                      ⚠️ Alert
                    </button>
                  </div>
                  <textarea 
                    value={entry.badHabit}
                    onChange={(e) => setEntry({...entry, badHabit: e.target.value})}
                    className="w-full bg-[#121212] border border-[#333] rounded-xl p-4 text-white placeholder-[#444] focus:border-white outline-none transition-colors font-body min-h-[100px] resize-y"
                    placeholder="What are you avoiding today? (e.g. Social scrolling)"
                  />
                  <div className="flex items-center gap-2 mt-3">
                    <div className={`w-10 h-5 rounded-full relative transition-colors ${entry.badHabitReminder ? 'bg-[#333]' : 'bg-[#222]'}`}>
                        <div className={`absolute top-1 w-3 h-3 rounded-full bg-[#666] transition-all ${entry.badHabitReminder ? 'left-6 bg-white' : 'left-1'}`} />
                    </div>
                    <span className="text-xs text-[#666] font-body">Create reminder to avoid tomorrow</span>
                  </div>
                </div>
             </div>
          )}

          {/* 3. METRICS (Always visible but Read-Only if past) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <RatingSlider 
              label="Energy Levels" 
              icon={Battery} 
              value={entry.energyRating} 
              onChange={(val: number) => isToday && setEntry({...entry, energyRating: val})} 
            />
            <RatingSlider 
              label="Diet Quality" 
              icon={Utensils} 
              value={entry.dietRating} 
              onChange={(val: number) => isToday && setEntry({...entry, dietRating: val})} 
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#1E1E1E] border border-[#333] p-5 rounded-2xl flex flex-col justify-between">
              <div className="flex justify-between items-start mb-2">
                  <label className="text-xs font-bold font-body text-[#666] uppercase tracking-wider">Unproductive Screen Time</label>
                  <Smartphone size={16} className="text-[#666]" />
              </div>
              <div className="flex items-end gap-2">
                  <input 
                    type="number"
                    value={entry.screenTime || ''}
                    onChange={(e) => isToday && setEntry({...entry, screenTime: parseInt(e.target.value)})}
                    className="text-3xl font-bold font-num bg-transparent text-white w-24 outline-none placeholder-[#333]"
                    placeholder="0"
                    disabled={!isToday}
                  />
                  <span className="text-sm text-[#666] mb-2 font-bold font-body">min</span>
              </div>
            </div>

            <div className="bg-[#1E1E1E] border border-[#333] p-5 rounded-2xl flex flex-col justify-between">
              <div className="flex justify-between items-start mb-2">
                  <label className="text-xs font-bold font-body text-[#666] uppercase tracking-wider">Money Spent</label>
                  <CurrencyIcon size={16} className="text-[#666]" />
              </div>
              <div className="flex items-end gap-1">
                  <span className="text-xl text-[#666] mb-1.5 font-num">{currencySymbol}</span>
                  <input 
                    type="number"
                    value={entry.moneySpent || ''}
                    onChange={(e) => isToday && setEntry({...entry, moneySpent: parseFloat(e.target.value)})}
                    className="text-3xl font-bold font-num bg-transparent text-white w-full outline-none placeholder-[#333]"
                    placeholder="0.00"
                    disabled={!isToday}
                  />
              </div>
            </div>
          </div>

          {/* 4. EVENING NOTES */}
          <div className="bg-[#1E1E1E] border border-[#333] p-6 rounded-[24px]">
            <div className="flex justify-between items-center mb-4">
                <label className="text-xs font-bold font-body text-[#666] uppercase tracking-wider">Evening Notes</label>
                <button 
                  onClick={() => isToday && setEntry({...entry, isPrivate: !entry.isPrivate})} 
                  className={`text-xs flex items-center gap-1 font-body ${entry.isPrivate ? 'text-white' : 'text-[#444]'} ${!isToday ? 'cursor-default' : ''}`}
                >
                  <Lock size={12} /> Private
                </button>
            </div>
            <textarea 
              value={entry.notes}
              onChange={(e) => setEntry({...entry, notes: e.target.value})}
              className="w-full h-32 bg-[#121212] border border-[#333] rounded-xl p-4 text-white placeholder-[#444] focus:border-white outline-none transition-colors resize-none font-body"
              placeholder="What went well? What could go better?"
              disabled={!isToday}
            />
          </div>
          
          {/* 5. SAVE BUTTON (Only Today) */}
          {isToday && (
            <button 
              onClick={handleSaveReflection}
              disabled={isSaving}
              className="w-full py-4 bg-white hover:bg-gray-200 text-black rounded-xl font-bold text-lg flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,255,255,0.1)] transition-all active:scale-95 font-display"
            >
              {isSaving ? 'Saving...' : <><Save size={20} /> Save Reflection</>}
            </button>
          )}

          {!isToday && (
             <div className="text-center text-[#666] text-xs font-body py-4">
                Viewing archived entry for {date.toLocaleDateString()}. Data is read-only.
             </div>
          )}
        </div>
      )}

      {/* --- VISUALIZATION VIEW --- */}
      {activeTab === 'visualization' && (
         <div className="space-y-6 animate-slide-up">
            
            {/* Script Editor */}
            <div className="bg-[#1E1E1E] border border-[#333] rounded-[24px] p-6 relative min-h-[300px]">
               <div className="flex justify-between items-center mb-4">
                  <label className="text-xs font-bold font-body text-[#666] uppercase tracking-wider">Your Script</label>
                  <button 
                    onClick={() => setIsEditingScript(!isEditingScript)}
                    className="text-xs flex items-center gap-1.5 text-[#888] hover:text-white px-3 py-1.5 rounded-full border border-[#333] hover:border-white transition-all font-body"
                  >
                     {isEditingScript ? <Save size={12}/> : <Edit2 size={12}/>}
                     {isEditingScript ? "Save Script" : "Edit Script"}
                  </button>
               </div>

               {isEditingScript ? (
                  <textarea 
                     value={script}
                     onChange={(e) => setScript(e.target.value)}
                     className="w-full h-[300px] bg-[#121212] border border-[#333] rounded-xl p-4 text-white placeholder-[#444] focus:border-white outline-none transition-colors resize-none font-body text-sm leading-relaxed"
                     placeholder="Write your ideal reality here in present tense..."
                  />
               ) : (
                  <div className="prose prose-invert max-w-none">
                     <p className="text-lg md:text-xl font-medium text-white leading-loose whitespace-pre-wrap font-display">
                        {script}
                     </p>
                  </div>
               )}
            </div>

            {/* Action Bar - Moved below script card (in flow) */}
            <div className="w-full">
               <button 
                 onClick={() => onLogVisualization(10)}
                 disabled={completedToday}
                 className={`
                    w-full py-4 rounded-xl font-bold font-display text-lg flex items-center justify-center gap-2 shadow-2xl transition-all active:scale-95 border
                    ${completedToday 
                       ? 'bg-[#1E1E1E] text-mono-success cursor-default border-mono-success/30' 
                       : 'bg-white hover:bg-gray-200 text-black border-transparent'}
                 `}
               >
                  {completedToday ? (
                     <>
                        <CheckCircle size={20} className="text-mono-success" />
                        Session Complete
                     </>
                  ) : (
                     <>
                        <Eye size={20} />
                        Mark Session Complete (+10 min)
                     </>
                  )}
               </button>
               <p className="text-center text-[10px] text-[#888] mt-3 font-body bg-[#1E1E1E] py-1.5 px-4 rounded-full w-fit mx-auto border border-[#333]">
                  {completedToday ? "Great work. Come back tomorrow to maintain your streak." : "Commit to the vision daily."}
               </p>
            </div>
         </div>
      )}

    </div>
  );
};
