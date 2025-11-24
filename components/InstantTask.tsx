import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Square, CheckCircle2, Zap, X, RotateCcw } from 'lucide-react';
import * as FirestoreService from '../services/firestoreService';
import { Task } from '../types';

interface InstantTaskProps {
  userId: string;
  onComplete: (task: Task) => void;
  direction?: 'ltr' | 'rtl';
}

type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';

const PRESETS = [5, 10, 15, 25, 45, 60];
const STORAGE_KEY = 'thrivio_instant_task_state_v2';

export const InstantTask: React.FC<InstantTaskProps> = ({ 
  userId, 
  onComplete,
  direction = 'rtl' 
}) => {
  // --- STATE ---
  const [title, setTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<number | ''>('');
  const [status, setStatus] = useState<TimerStatus>('idle');
  
  // We keep a simple state for "completed" or "paused" display, 
  // but the running timer uses Refs for high-performance updates.
  const [displayTime, setDisplayTime] = useState('00:00');

  // Refs for Animation & Logic
  const barRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const timeTextRef = useRef<HTMLSpanElement>(null);
  const rafRef = useRef<number | null>(null);

  const stateRef = useRef({
    endTime: null as number | null,
    totalDuration: 0, // seconds
    status: 'idle' as TimerStatus,
    pausedRemaining: null as number | null // ms
  });

  // --- PERSISTENCE ---
  const saveState = (updates: Partial<typeof stateRef.current> & { title?: string, durationMinutes?: number | '' }) => {
    const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const newState = { ...current, ...updates };
    // Always persist form data if available
    if (title) newState.title = title;
    if (durationMinutes) newState.durationMinutes = durationMinutes;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
  };

  const clearState = () => {
    localStorage.removeItem(STORAGE_KEY);
  };

  // --- HELPER: Format Time ---
  const formatTime = (ms: number) => {
    const totalSec = Math.ceil(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // --- INITIALIZATION ---
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.title) setTitle(parsed.title);
        if (parsed.durationMinutes) setDurationMinutes(parsed.durationMinutes);
        
        if (parsed.status === 'running' && parsed.endTime) {
          const now = Date.now();
          if (now >= parsed.endTime) {
            // Expired while closed
            setStatus('idle');
            clearState();
          } else {
            // Resume Running
            setStatus('running');
            stateRef.current = {
              endTime: parsed.endTime,
              totalDuration: parsed.totalDuration,
              status: 'running',
              pausedRemaining: null
            };
            tick();
          }
        } else if (parsed.status === 'paused' && parsed.pausedRemaining) {
          // Resume Paused
          setStatus('paused');
          stateRef.current = {
             endTime: null,
             totalDuration: parsed.totalDuration,
             status: 'paused',
             pausedRemaining: parsed.pausedRemaining
          };
          setDisplayTime(formatTime(parsed.pausedRemaining));
          
          // Set initial bar position for paused state
          requestAnimationFrame(() => {
             const progress = Math.max(0, Math.min(1, 1 - (parsed.pausedRemaining / (parsed.totalDuration * 1000))));
             updateVisuals(progress, parsed.pausedRemaining);
          });
        }
      } catch (e) {
        console.error("Failed to parse saved task state", e);
        clearState();
      }
    }
    
    return () => {
       if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- VISUAL UPDATER ---
  const updateVisuals = (progress: number, remainingMs: number) => {
      // 1. Bar Scale
      if (barRef.current) {
         barRef.current.style.transform = `scaleX(${progress})`;
      }

      // 2. Floating Label Position
      if (labelRef.current) {
          // RTL: Grows Right->Left. Leading edge is at (1-progress)*100% from Left.
          // LTR: Grows Left->Right. Leading edge is at (progress)*100% from Left.
          const posPercent = direction === 'rtl' ? (1 - progress) * 100 : progress * 100;
          labelRef.current.style.left = `${posPercent}%`;
      }

      // 3. Time Text
      const formatted = formatTime(remainingMs);
      if (timeTextRef.current) {
          timeTextRef.current.textContent = formatted;
      }
  };

  // --- TIMER ENGINE ---
  const tick = () => {
    const { status, endTime, totalDuration } = stateRef.current;
    
    if (status !== 'running' || !endTime) return;

    const now = Date.now();
    const remainingMs = Math.max(0, endTime - now);

    if (remainingMs <= 0) {
      finishTask();
      return;
    }

    const totalMs = totalDuration * 1000;
    const progress = Math.max(0, Math.min(1, 1 - (remainingMs / totalMs)));

    updateVisuals(progress, remainingMs);

    rafRef.current = requestAnimationFrame(tick);
  };

  const startTimer = () => {
    if (!title.trim() || !durationMinutes) return;

    const seconds = Number(durationMinutes) * 60;
    const now = Date.now();
    const endTime = now + seconds * 1000;

    // State
    setStatus('running');
    
    // Logic
    stateRef.current = {
      endTime,
      totalDuration: seconds,
      status: 'running',
      pausedRemaining: null
    };

    saveState({ 
      title, 
      durationMinutes, 
      status: 'running', 
      endTime, 
      totalDuration: seconds, 
      pausedRemaining: null 
    });

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    tick();
  };

  const pauseTimer = () => {
    if (stateRef.current.status !== 'running' || !stateRef.current.endTime) return;

    const now = Date.now();
    const remaining = Math.max(0, stateRef.current.endTime - now);

    setStatus('paused');
    setDisplayTime(formatTime(remaining));

    stateRef.current = {
       ...stateRef.current,
       status: 'paused',
       endTime: null,
       pausedRemaining: remaining
    };

    saveState({
       status: 'paused',
       endTime: null,
       pausedRemaining: remaining
    });

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
  };

  const resumeTimer = () => {
    if (stateRef.current.status !== 'paused' || !stateRef.current.pausedRemaining) return;

    const now = Date.now();
    const newEndTime = now + stateRef.current.pausedRemaining;

    setStatus('running');

    stateRef.current = {
       ...stateRef.current,
       status: 'running',
       endTime: newEndTime,
       pausedRemaining: null
    };

    saveState({
       status: 'running',
       endTime: newEndTime,
       pausedRemaining: null
    });

    tick();
  };

  const stopTimer = () => {
    setStatus('idle');
    setTitle('');
    setDurationMinutes('');
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    clearState();
    
    // Reset visuals
    if (barRef.current) barRef.current.style.transform = `scaleX(0)`;
  };

  const finishTask = async () => {
    setStatus('completed');
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    clearState();
    
    // Ensure bar is full visually
    if (barRef.current) barRef.current.style.transform = `scaleX(1)`;

    const newTask: Task = {
      id: Date.now().toString(),
      title: title,
      date: new Date().toISOString().split('T')[0],
      isCompleted: true,
      priority: 'high',
      category: 'Instant',
      durationMinutes: typeof durationMinutes === 'number' ? durationMinutes : 0,
      startedAt: new Date(Date.now() - (stateRef.current.totalDuration * 1000)).toISOString()
    };

    try {
      await FirestoreService.saveTask(userId, newTask);
      onComplete(newTask);
      
      // Reset UI after delay
      setTimeout(() => {
        setStatus('idle');
        setTitle('');
        setDurationMinutes('');
        if (barRef.current) {
           barRef.current.style.transform = `scaleX(0)`;
        }
      }, 3000);
    } catch (e) {
      console.error("Failed to save instant task", e);
    }
  };

  // --- RENDER ---

  if (status === 'idle' || status === 'completed') {
    return (
      <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-[20px] p-5 overflow-hidden animate-fade-in relative transition-all duration-300">
        {status === 'completed' && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-20 backdrop-blur-sm animate-fade-in">
             <div className="text-center">
                <CheckCircle2 size={40} className="text-mono-success mx-auto mb-2 animate-bounce-short" />
                <p className="text-white font-bold font-display text-lg">Task Complete</p>
                <p className="text-[#888] text-xs font-body">Saved to history</p>
             </div>
          </div>
        )}

        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-yellow-500/10 flex items-center justify-center border border-yellow-500/20">
             <Zap size={16} className="text-yellow-500" />
          </div>
          <div>
             <h3 className="text-sm font-bold text-white font-display">Instant Task</h3>
             <p className="text-[10px] text-[#666] font-body">Time-boxed execution</p>
          </div>
        </div>

        <div className="space-y-4">
           <div className="flex gap-3">
              <input 
                 className="flex-1 bg-[#121212] border border-[#333] rounded-xl px-4 py-3 text-white placeholder-[#444] text-sm focus:border-white outline-none font-body transition-colors"
                 placeholder="What needs doing now?"
                 value={title}
                 onChange={(e) => setTitle(e.target.value)}
              />
              <div className="relative w-24 flex-shrink-0">
                 <input 
                    type="number"
                    className="w-full bg-[#121212] border border-[#333] rounded-xl px-3 py-3 text-white placeholder-[#444] text-sm focus:border-white outline-none font-num text-center transition-colors"
                    placeholder="Min"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(parseInt(e.target.value) || '')}
                 />
              </div>
           </div>

           <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {PRESETS.map(m => (
                 <button
                   key={m}
                   onClick={() => setDurationMinutes(m)}
                   className={`
                      px-3 py-1.5 rounded-lg text-xs font-bold font-num border transition-all whitespace-nowrap
                      ${durationMinutes === m 
                         ? 'bg-white text-black border-white' 
                         : 'bg-[#121212] text-[#666] border-[#333] hover:border-[#666] hover:text-white'}
                   `}
                 >
                    {m}m
                 </button>
              ))}
           </div>

           <button 
             onClick={startTimer}
             disabled={!title || !durationMinutes}
             className="w-full bg-white text-black h-12 rounded-xl font-bold font-display text-sm hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2"
           >
              <Play size={16} fill="currentColor" /> Start Timer
           </button>
        </div>
      </div>
    );
  }

  // ACTIVE STATE (RUNNING / PAUSED)
  // We use a compact bar layout
  return (
    <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-[20px] h-[80px] overflow-hidden animate-slide-up relative group shadow-lg">
       
       {/* 1. Background Fill Layer */}
       <div className="absolute inset-0 bg-[#121212] z-0">
          <div 
             ref={barRef}
             className="absolute inset-0 bg-yellow-500"
             style={{ 
               transform: 'scaleX(0)',
               transformOrigin: direction === 'rtl' ? 'right' : 'left',
               willChange: 'transform',
               // Transition only enabled if not updated by rAF, but here we update by rAF. 
               // However, for Pause/Resume transitions we might want it.
               transition: 'transform 0.1s linear'
             }}
          />
       </div>

       {/* 2. Content Layer */}
       <div className="absolute inset-0 z-10 flex items-center justify-between px-6 pointer-events-none">
          <h3 className="text-white font-bold font-display truncate pr-4 drop-shadow-md mix-blend-difference">{title}</h3>
          
          <div className="flex items-center gap-2 pointer-events-auto">
             {status === 'running' ? (
                <button 
                   onClick={pauseTimer}
                   className="h-10 w-10 bg-black/20 hover:bg-black/40 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-colors border border-white/10"
                >
                   <Pause size={16} fill="currentColor" />
                </button>
             ) : (
                <button 
                   onClick={resumeTimer}
                   className="h-10 w-10 bg-white text-black rounded-full flex items-center justify-center transition-colors shadow-lg"
                >
                   <Play size={16} fill="currentColor" />
                </button>
             )}
             
             <button 
                onClick={finishTask}
                className="h-10 w-10 bg-black/20 hover:bg-black/40 backdrop-blur-md rounded-full flex items-center justify-center text-white transition-colors border border-white/10"
             >
                <CheckCircle2 size={18} />
             </button>

             <button 
                onClick={stopTimer}
                className="h-10 w-10 bg-black/20 hover:bg-black/40 backdrop-blur-md rounded-full flex items-center justify-center text-white/70 hover:text-red-400 transition-colors border border-white/10"
             >
                <X size={16} />
             </button>
          </div>
       </div>

       {/* 3. Floating Time Label */}
       <div 
          ref={labelRef}
          className="absolute top-0 bottom-0 z-20 flex items-center pointer-events-none will-change-transform"
          style={{ 
             left: direction === 'rtl' ? '100%' : '0%',
             transform: 'translateX(-50%)',
             transition: status === 'paused' ? 'left 0.3s ease-out' : 'none'
          }}
       >
          <div className="bg-black text-white px-3 py-1 rounded-full text-xs font-bold font-num border border-white/20 shadow-xl whitespace-nowrap min-w-[60px] text-center">
             <span ref={timeTextRef}>{displayTime || formatTime(stateRef.current.totalDuration * 1000)}</span>
          </div>
       </div>

    </div>
  );
};
