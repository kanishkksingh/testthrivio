
import React, { useState, useEffect } from 'react';
import { Plus, Droplets, RotateCcw } from 'lucide-react';
import { Button } from './Button';

interface WaterTrackerProps {
  date: string; // YYYY-MM-DD
  currentIntake: number; // ml
  onUpdateIntake: (amount: number) => void;
}

export const WaterTracker: React.FC<WaterTrackerProps> = ({ date, currentIntake, onUpdateIntake }) => {
  const [goal, setGoal] = useState(2400);
  const [glassSize, setGlassSize] = useState(300);

  // Load local settings (read-only for now as UI is removed)
  useEffect(() => {
    const saved = localStorage.getItem('water_tracker_settings');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.goal) setGoal(parsed.goal);
      if (parsed.glassSize) setGlassSize(parsed.glassSize);
    }
  }, []);

  const glassesCount = Math.ceil(goal / glassSize);
  const percentage = Math.min(100, Math.round((currentIntake / goal) * 100));

  const handleGlassClick = (index: number) => {
    const amountAtGlass = (index + 1) * glassSize;
    const amountPrev = index * glassSize;

    if (currentIntake >= amountAtGlass) {
       if (currentIntake === amountAtGlass) {
          onUpdateIntake(amountPrev);
       } else {
          onUpdateIntake(amountAtGlass);
       }
    } else {
       onUpdateIntake(amountAtGlass);
    }
  };

  const handleReset = () => {
    if (confirm("Reset today's water log?")) {
      onUpdateIntake(0);
    }
  };

  return (
    <div className="bg-[#121212] border border-[#2A2A2A] rounded-[24px] p-6 relative overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-500/10 rounded-lg flex items-center justify-center border border-blue-500/20">
                    <Droplets size={16} className="text-blue-400" />
                </div>
                <div>
                   <h2 className="text-sm font-bold font-body text-white uppercase tracking-wider">Water Intake</h2>
                   <p className="text-[10px] text-[#666] font-num">{date}</p>
                </div>
            </div>
            <div className="flex items-center gap-2">
                {currentIntake > 0 && (
                   <button onClick={handleReset} className="p-2 text-[#444] hover:text-red-400 transition-colors" title="Reset">
                      <RotateCcw size={16} />
                   </button>
                )}
            </div>
        </div>

        {/* Glass Grid */}
        <div className="grid grid-cols-4 md:grid-cols-8 gap-x-4 gap-y-6 mb-8 px-2">
           {Array.from({ length: glassesCount }).map((_, i) => {
              const glassStart = i * glassSize;
              const glassEnd = (i + 1) * glassSize;
              let fillRatio = 0;
              
              if (currentIntake >= glassEnd) {
                 fillRatio = 1;
              } else if (currentIntake > glassStart) {
                 fillRatio = (currentIntake - glassStart) / glassSize;
              }

              return (
                 <div key={i} className="flex flex-col items-center gap-2 group">
                    <button 
                       onClick={() => handleGlassClick(i)}
                       className="relative w-8 h-12 md:w-10 md:h-14 rounded-b-md border-2 border-[#444] hover:border-[#666] transition-colors overflow-hidden active:scale-95 duration-200 bg-[#1A1A1A]"
                    >
                       <div 
                          className="absolute bottom-0 left-0 right-0 bg-white transition-all duration-300 ease-out opacity-20"
                          style={{ height: `${fillRatio * 100}%` }}
                       >
                          {fillRatio === 1 && <div className="absolute inset-0 bg-white/20 animate-pulse" />}
                       </div>
                       {/* Glass Glint Effect */}
                       <div className="absolute top-0 right-1 w-0.5 h-full bg-white/5" />
                    </button>
                    <span className="text-[9px] text-[#444] font-num group-hover:text-[#666]">{glassSize}</span>
                 </div>
              );
           })}
        </div>

        {/* Footer Stats & CTA */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 pt-4 border-t border-[#222]">
           <div className="flex items-center gap-4 w-full md:w-auto">
              <div className="relative w-12 h-12 flex items-center justify-center flex-shrink-0">
                 <svg className="w-full h-full transform -rotate-90">
                    <circle cx="24" cy="24" r="22" stroke="#222" strokeWidth="3" fill="transparent" />
                    <circle 
                      cx="24" cy="24" r="22" 
                      stroke="#FFFFFF" 
                      strokeWidth="3" 
                      fill="transparent"
                      strokeDasharray={138}
                      strokeDashoffset={138 - (138 * percentage) / 100}
                      strokeLinecap="round"
                      className="transition-all duration-500 opacity-20"
                    />
                 </svg>
                 <span className="absolute text-[10px] font-bold text-white font-num">{percentage}%</span>
              </div>
              <div>
                 <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold text-white font-num">{currentIntake}</span>
                    <span className="text-xs text-[#666] font-body">/ {goal} ml</span>
                 </div>
                 <p className="text-[10px] text-[#444] font-body">Daily Hydration Goal</p>
              </div>
           </div>

           <Button onClick={() => onUpdateIntake(currentIntake + glassSize)} className="w-full md:w-auto px-6 h-10 text-sm bg-white text-black hover:bg-gray-200 font-body">
              <Plus size={16} /> Add Glass
           </Button>
        </div>
    </div>
  );
};
