
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Zap, Skull, Lock, Brain, AlertTriangle, 
  Play, XOctagon, CheckCircle2, RefreshCw, AlertCircle, Volume2,
  Shuffle, Ban, ThermometerSnowflake
} from 'lucide-react';
import { Button } from './Button';

// --- CONSTANTS ---

const WARNING_SOUND_URL = 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3';

const ROASTS = [
  "Going back to the scroll hole?",
  "Your attention span is cooked.",
  "Dopamine addict behavior detected.",
  "Weakness identified.",
  "Your ancestors survived winters; you can't survive 15 minutes.",
  "Folding under zero pressure.",
  "The algorithm owns you.",
  "Mediocrity loves company. Go join it.",
  "Return to the cage, dopamine rat."
];

const MICRO_TASKS = [
  "Do 10 pushups right now.",
  "Drink a full glass of water.",
  "Stand up and stretch (touch toes).",
  "Close eyes, count to 60 slowly.",
  "Clean one messy file off your desktop.",
  "Box breathe: 4s in, 4s hold, 4s out, 4s hold.",
  "Wipe down your screen/keyboard.",
  "Write down one goal for tomorrow.",
  "Fix your posture. Chin tuck.",
  "Look at something 20ft away for 20s."
];

// --- TYPES ---

type FocusStatus = 'idle' | 'running' | 'shame' | 'failed' | 'completed';

interface FocusPageProps {
  onFocusComplete?: (minutes: number, strikes: number, success: boolean) => void;
}

// --- COMPONENT ---

export const FocusPage: React.FC<FocusPageProps> = ({ onFocusComplete }) => {
  // Configuration
  const [selectedDuration, setSelectedDuration] = useState(25);
  
  // State
  const [status, setStatus] = useState<FocusStatus>('idle');
  const [strikes, setStrikes] = useState(0);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [dopamineTask, setDopamineTask] = useState<string | null>(null);
  const [roastMessage, setRoastMessage] = useState<string>("");
  
  // Refs for Logic
  const endTimeRef = useRef<number | null>(null);
  const requestRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const originalTitleRef = useRef(document.title);

  // --- INITIALIZATION ---

  useEffect(() => {
    audioRef.current = new Audio(WARNING_SOUND_URL);
    audioRef.current.volume = 0.6;
    return () => {
      document.title = originalTitleRef.current;
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // --- ROBUST TIMER ENGINE ---

  const tick = useCallback(() => {
    if (status !== 'running' || !endTimeRef.current) return;

    const now = Date.now();
    const remainingMs = endTimeRef.current - now;
    const remainingSec = Math.ceil(remainingMs / 1000);

    if (remainingSec <= 0) {
      handleComplete();
    } else {
      setTimeLeft(remainingSec);
      requestRef.current = requestAnimationFrame(tick);
    }
  }, [status]);

  // Resume timer calculation on status change (e.g. back from background)
  useEffect(() => {
    if (status === 'running') {
      requestRef.current = requestAnimationFrame(tick);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [status, tick]);

  // --- ANTI-ROT (Tab Police) ---

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && status === 'running') {
        handleStrike();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [status, strikes]);

  // --- ACTIONS ---

  const handleStrike = () => {
    // 1. Sound
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }
    
    // 2. Title Flash
    document.title = "DON'T ROT! 😡";
    setTimeout(() => { if(status === 'running') document.title = "FOCUS MODE"; }, 2000);

    // 3. Logic
    const newStrikes = strikes + 1;
    setStrikes(newStrikes);
    if (newStrikes >= 3) {
      handleFail();
    }
  };

  const startSession = async () => {
    // Permission for notifications (optional) - SAFE CHECK
    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      await Notification.requestPermission();
    }
    
    // Init Audio on user interaction
    if (audioRef.current) {
      audioRef.current.play().then(() => {
        audioRef.current?.pause();
        audioRef.current!.currentTime = 0;
      }).catch(() => {});
    }

    const ms = selectedDuration * 60 * 1000;
    endTimeRef.current = Date.now() + ms;
    setTimeLeft(selectedDuration * 60);
    setStrikes(0);
    setDopamineTask(null);
    setStatus('running');
  };

  const triggerGiveUp = () => {
    const randomRoast = ROASTS[Math.floor(Math.random() * ROASTS.length)];
    setRoastMessage(randomRoast);
    setStatus('shame');
  };

  const acceptFailure = () => {
    setStatus('idle');
    setTimeLeft(selectedDuration * 60);
    document.title = originalTitleRef.current;
  };

  const handleFail = () => {
    setStatus('failed');
    if (audioRef.current) audioRef.current.play().catch(()=>{});
  };

  const handleComplete = () => {
    setStatus('completed');
    // SAFE CHECK
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification("Protocol Complete", { body: `Target secured: ${selectedDuration}m focus.` });
    }
    // SAVE DATA TO FIREBASE (Via App.tsx prop)
    if (onFocusComplete) {
       onFocusComplete(selectedDuration, strikes, true);
    }
  };

  const shuffleMicroTask = () => {
    let newTask = dopamineTask;
    // Ensure we don't get the same task twice
    while (newTask === dopamineTask) {
       newTask = MICRO_TASKS[Math.floor(Math.random() * MICRO_TASKS.length)];
    }
    setDopamineTask(newTask);
  };

  // --- FORMATTERS ---

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Circular Progress Calculation
  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const progress = status === 'idle' ? 1 : timeLeft / (selectedDuration * 60);
  const dashOffset = circumference - progress * circumference;

  // --- VIEWS ---

  if (status === 'failed') {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-mono-error/10 animate-fade-in relative overflow-hidden rounded-[24px] border-2 border-mono-error p-6 text-center">
        <div className="absolute inset-0 bg-mono-error/5 animate-pulse" />
        <Skull size={80} className="text-mono-error mb-6 relative z-10" />
        <h2 className="text-5xl font-display font-bold text-white mb-4 relative z-10 tracking-tighter">TERMINATED</h2>
        <p className="text-mono-text-secondary mb-8 relative z-10 font-mono text-lg uppercase">
          Distraction threshold exceeded.<br/>Protocol breached.
        </p>
        <Button onClick={acceptFailure} className="relative z-10 bg-mono-error text-white border-none hover:bg-red-600 px-8 py-4 font-display">
          REBOOT SYSTEM
        </Button>
      </div>
    );
  }

  if (status === 'completed') {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-mono-success/5 animate-fade-in rounded-[24px] border border-mono-success/30 text-center p-6">
        <CheckCircle2 size={80} className="text-mono-success mb-6" />
        <h2 className="text-5xl font-display font-bold text-white mb-4 tracking-tighter">SECURED</h2>
        <p className="text-mono-text-secondary mb-8 font-mono text-lg uppercase">
          Session complete.<br/>+{selectedDuration} minutes added to log.
        </p>
        <Button onClick={acceptFailure} className="bg-mono-success text-black border-none hover:bg-green-400 px-8 py-4 font-display">
          ACKNOWLEDGE
        </Button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-mono-bg relative animate-fade-in p-8 md:p-10 rounded-[24px] border border-[#222]">
      
      {/* HEADER */}
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-display font-bold text-white">Focus</h1>
        {status === 'running' && (
          <div className="font-num text-xs text-mono-text-tertiary flex items-center gap-2">
            STRIKES: 
            <div className="flex gap-1">
              {[0,1,2].map(i => (
                <div key={i} className={`w-2 h-2 rounded-full ${i < strikes ? 'bg-mono-error' : 'bg-[#333]'}`} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MAIN INTERFACE */}
      <div className="flex-1 flex flex-col items-center justify-center relative z-10">
        
        {/* IDLE STATE */}
        {status === 'idle' && (
          <div className="w-full max-w-sm flex flex-col items-center gap-8 animate-slide-up">
             <div className="text-center space-y-2">
                <h1 className="text-4xl font-display font-bold text-white">Lock In.</h1>
                <p className="text-mono-text-tertiary text-sm font-body">Select duration to initiate lockdown.</p>
             </div>

             <div className="grid grid-cols-3 gap-3 w-full">
               {[15, 25, 45, 60, 90].map(m => (
                 <button
                   key={m}
                   onClick={() => setSelectedDuration(m)}
                   className={`
                     py-4 rounded-[16px] font-bold font-num text-xl border-2 transition-all
                     ${selectedDuration === m 
                        ? 'bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.2)]' 
                        : 'bg-[#121212] text-mono-text-secondary border-[#333] hover:border-[#666]'}
                   `}
                 >
                   {m}
                 </button>
               ))}
             </div>

             <Button onClick={startSession} fullWidth className="h-16 text-xl tracking-widest mt-4 font-bold border-2 border-white font-display">
                INITIATE
             </Button>
             
             <div className="flex items-center gap-2 text-[10px] text-mono-text-tertiary bg-[#1E1E1E] px-3 py-2 rounded-full border border-[#333] font-body">
                <AlertTriangle size={12} className="text-mono-warning" />
                <span>App switching triggers a strike. 3 strikes = fail.</span>
             </div>
          </div>
        )}

        {/* RUNNING STATE */}
        {status === 'running' && (
           <div className="flex flex-col items-center w-full max-w-md relative">
              
              {/* Circular Timer */}
              <div className="relative w-[300px] h-[300px] mb-8 flex items-center justify-center">
                 {/* Background Circle */}
                 <svg className="absolute inset-0 w-full h-full transform -rotate-90">
                    <circle
                      cx="150" cy="150" r={radius}
                      stroke="#1E1E1E" strokeWidth="8" fill="transparent"
                    />
                    <circle
                      cx="150" cy="150" r={radius}
                      stroke="white" strokeWidth="8" fill="transparent"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                      className="transition-all duration-1000 ease-linear"
                    />
                 </svg>
                 
                 {/* Digital Time */}
                 <div className="flex flex-col items-center relative z-10">
                    <span className="text-[64px] font-num font-bold text-white leading-none tracking-tighter drop-shadow-[0_0_15px_rgba(255,255,255,0.4)]">
                       {formatTime(timeLeft)}
                    </span>
                    <span className="text-xs text-mono-text-tertiary uppercase tracking-[0.3em] mt-2 font-body">Time Remaining</span>
                 </div>
              </div>

              {/* Dopamine Menu */}
              <div className="w-full bg-[#121212] border border-dashed border-[#444] rounded-[20px] p-5 mb-6 relative overflow-hidden group transition-all hover:border-[#666]">
                 <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-50" />
                 
                 <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-2">
                       <Brain size={16} className="text-mono-text-secondary" />
                       <span className="text-xs font-bold uppercase tracking-wider text-mono-text-secondary font-body">Dopamine Menu</span>
                    </div>
                    <button onClick={shuffleMicroTask} className="p-2 hover:bg-white/10 rounded-lg transition-colors text-white">
                       <Shuffle size={16} />
                    </button>
                 </div>

                 {dopamineTask ? (
                    <div className="animate-fade-in">
                       <p className="text-lg font-bold text-white mb-3 leading-tight font-display">"{dopamineTask}"</p>
                       <button 
                         onClick={() => setDopamineTask(null)}
                         className="w-full py-2 bg-white text-black font-bold text-xs uppercase rounded-lg hover:bg-gray-200 transition-colors font-body"
                       >
                         Mark Complete
                       </button>
                    </div>
                 ) : (
                    <div className="text-center py-2 opacity-50">
                       <p className="text-xs text-[#666] font-body">Urge to scroll? Feeling stuck?</p>
                       <p className="text-xs text-[#666] font-bold mt-1 font-body">Hit shuffle for a reset task.</p>
                    </div>
                 )}
              </div>

              {/* Abort Button */}
              <button 
                onClick={triggerGiveUp}
                className="text-xs font-mono text-[#444] hover:text-mono-error transition-colors uppercase tracking-widest border-b border-transparent hover:border-mono-error pb-0.5"
              >
                 Abort Session
              </button>
           </div>
        )}
      </div>

      {/* SHAME MODAL */}
      {status === 'shame' && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-6 animate-fade-in">
           <div className="w-full max-w-md bg-[#121212] border border-mono-border rounded-[24px] p-8 text-center shadow-2xl">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6 border border-white/10">
                 <ThermometerSnowflake size={32} className="text-white" />
              </div>
              
              <h2 className="text-2xl font-bold font-display text-white mb-2">Giving up already?</h2>
              <div className="h-px w-12 bg-mono-border mx-auto mb-6" />
              
              <p className="text-xl font-medium font-body text-white mb-8 leading-relaxed">
                 "{roastMessage}"
              </p>

              <div className="space-y-3">
                 <button 
                   onClick={() => setStatus('running')}
                   className="w-full py-4 bg-white text-black font-bold rounded-xl hover:bg-gray-200 transition-colors font-display"
                 >
                    Wait, I can keep going
                 </button>
                 <button 
                   onClick={acceptFailure}
                   className="w-full py-4 bg-transparent text-[#666] font-medium text-sm hover:text-white transition-colors font-body"
                 >
                    I accept my failure
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Active Vignette */}
      {status === 'running' && (
         <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_150px_rgba(0,0,0,0.9)] rounded-[24px] border border-white/5" />
      )}
    </div>
  );
};
