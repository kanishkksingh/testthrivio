
import React, { useState, useEffect } from 'react';
import { Task } from '../types';
import { Check, Clock, MapPin, Bell, Timer, Trash2 } from 'lucide-react';

interface TaskCardProps {
  task: Task;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

// --- SMART SYNC HELPERS ---

const formatForGoogle = (dateStr: string, timeStr?: string) => {
  // Robust parsing of YYYY-MM-DD to avoid timezone shifts
  const [year, month, day] = dateStr.split('-').map(Number);
  
  // formatted date string for URL
  const yyyy = String(year);
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const dateKey = `${yyyy}${mm}${dd}`;

  if (!timeStr) {
    // All day event: End date must be the next day
    const d = new Date(year, month - 1, day);
    d.setDate(d.getDate() + 1);
    
    const nextY = d.getFullYear();
    const nextM = String(d.getMonth() + 1).padStart(2, '0');
    const nextD = String(d.getDate()).padStart(2, '0');
    
    return { start: dateKey, end: `${nextY}${nextM}${nextD}`, isAllDay: true };
  }

  const [hours, minutes] = timeStr.split(':').map(Number);
  
  // Start Time
  const start = `${dateKey}T${String(hours).padStart(2, '0')}${String(minutes).padStart(2, '0')}00`;
  
  // End Time (Default 1 hour duration)
  const d = new Date(year, month - 1, day, hours, minutes);
  d.setHours(d.getHours() + 1);
  
  const endY = d.getFullYear();
  const endM = String(d.getMonth() + 1).padStart(2, '0');
  const endD = String(d.getDate()).padStart(2, '0');
  const endH = String(d.getHours()).padStart(2, '0');
  const endMin = String(d.getMinutes()).padStart(2, '0');
  
  const end = `${endY}${endM}${endD}T${endH}${endMin}00`;
  
  return { start, end, isAllDay: false };
};

const openGoogleCalendar = (title: string, date: string, time?: string, description?: string) => {
  const { start, end } = formatForGoogle(date, time);
  const details = description || "Logged via Thrivio";
  const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${start}/${end}&details=${encodeURIComponent(details)}`;
  window.open(url, '_blank');
};

export const TaskCard: React.FC<TaskCardProps> = ({ task, onToggle, onDelete }) => {
  const [timeLeft, setTimeLeft] = useState<string>('');
  const [progress, setProgress] = useState<number>(0);

  // --- TIMER LOGIC ---
  useEffect(() => {
    let interval: any;
    
    if (task.durationMinutes && task.startedAt && !task.isCompleted) {
      const updateTimer = () => {
         const start = new Date(task.startedAt!).getTime();
         const durationMs = task.durationMinutes! * 60 * 1000;
         const now = Date.now();
         const elapsed = now - start;
         const remaining = durationMs - elapsed;

         if (remaining <= 0) {
            setTimeLeft('0m left');
            setProgress(100);
         } else {
            const p = (elapsed / durationMs) * 100;
            setProgress(Math.min(p, 100));

            // Format Remaining
            if (remaining > 3600000) {
               setTimeLeft(`${Math.ceil(remaining / 3600000)}h left`);
            } else {
               setTimeLeft(`${Math.ceil(remaining / 60000)}m left`);
            }
         }
      };

      updateTimer(); // Initial call
      interval = setInterval(updateTimer, 1000); // Tick every second
    }

    return () => {
       if(interval) clearInterval(interval);
    };
  }, [task]);
  
  const statusColor = {
    high: 'bg-mono-error',
    medium: 'bg-mono-warning',
    low: 'bg-mono-success'
  };

  const handleGoogleSync = (e: React.MouseEvent) => {
    e.stopPropagation();
    openGoogleCalendar(task.title, task.date, task.time, task.description);
  };

  // Alert Status Logic
  let isAlertActive = false;
  // let isAlertPast = false;

  if (task.time && !task.isCompleted) {
      const now = new Date();
      const [h, m] = task.time.split(':').map(Number);
      const taskTime = new Date();
      taskTime.setHours(h, m, 0, 0);
      
      if (taskTime < now && (now.getTime() - taskTime.getTime() > 60000)) {
         // isAlertPast = true;
      } else {
         isAlertActive = true;
      }
  }

  return (
    <div 
      onClick={() => onToggle(task.id)}
      className={`
        group
        relative 
        bg-mono-card 
        rounded-[18px] 
        p-4 
        flex 
        items-center 
        justify-between 
        shadow-lg shadow-black/20
        mb-3
        cursor-pointer
        transition-all duration-300
        hover:translate-y-[-2px]
        overflow-hidden
        ${task.isCompleted ? 'opacity-50' : 'opacity-100'}
      `}
    >
      {/* Progress Bar Background for Timer Tasks */}
      {task.durationMinutes && !task.isCompleted && (
         <div 
           className="absolute top-0 bottom-0 left-0 bg-white/10 transition-all duration-1000 ease-linear pointer-events-none"
           style={{ width: `${100 - progress}%` }}
         />
      )}

      <div className="flex items-center gap-4 overflow-hidden flex-1 relative z-10">
        {/* Custom Checkbox */}
        <div 
          className={`
            w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-300
            ${task.isCompleted 
              ? 'bg-white border-white' 
              : 'border-[#444] group-hover:border-white'}
          `}
        >
          {task.isCompleted && <Check size={14} className="text-black" />}
        </div>

        <div className="flex flex-col">
          <h3 className={`font-body font-medium text-[16px] text-white transition-all ${task.isCompleted ? 'line-through text-mono-text-tertiary' : ''}`}>
            {task.title}
          </h3>
          <div className="flex items-center gap-3 mt-1">
            
            {/* Standard Time Display */}
            {task.time && (
               <span className={`text-[12px] flex items-center gap-1 ${task.isCompleted ? 'text-mono-text-tertiary' : 'font-num text-xs bg-white/10 px-2 py-1 rounded text-white'}`}>
                 <Clock size={12} />
                 {task.time}
                 {!task.isCompleted && isAlertActive && <Bell size={10} className="text-mono-success fill-mono-success animate-pulse ml-1" />}
               </span>
            )}
            
            {/* Active Timer Display */}
            {task.durationMinutes && !task.isCompleted && (
               <span className="text-[12px] flex items-center gap-1 font-num text-xs bg-blue-500/20 text-blue-200 px-2 py-1 rounded border border-blue-500/30">
                  <Timer size={12} className="animate-pulse" />
                  {timeLeft}
               </span>
            )}

            {task.location && (
              <span className="text-[12px] text-mono-text-tertiary flex items-center gap-1 font-body">
                <MapPin size={12} />
                {task.location}
              </span>
            )}
             <div className={`w-1.5 h-1.5 rounded-full ${statusColor[task.priority]}`} />
          </div>
        </div>
      </div>
      
      {/* Actions */}
      <div className="relative z-20 flex items-center gap-1">
        {/* Sync Actions - Direct Google Calendar */}
        {!task.isCompleted && (
           <button 
             onClick={handleGoogleSync}
             className="p-2 text-mono-text-tertiary hover:text-white hover:bg-white/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
             title="Sync to Google Calendar"
           >
              <Bell size={18} />
           </button>
        )}

        {/* Delete Action */}
        <button 
           onClick={(e) => { e.stopPropagation(); onDelete(task.id); }}
           className="p-2 text-mono-text-tertiary hover:text-red-500 hover:bg-white/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
           title="Delete Task"
        >
           <Trash2 size={18} />
        </button>
      </div>
    </div>
  );
};
