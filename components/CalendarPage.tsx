import React, { useState, useEffect, useRef } from 'react';
import { 
  ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon, 
  Clock, MapPin, MoreHorizontal, RefreshCw, 
  CheckCircle2, X, Lock, Globe, Server, Database, Search, ArrowLeft
} from 'lucide-react';
import { CalendarEvent, CalendarViewType, CalendarProvider, CalendarSyncStatus } from '../types';
import * as FirestoreService from '../services/firestoreService';
import { auth } from '../services/firebase';
import { Button } from './Button';

// --- UTILS ---
const WEEK_DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

const formatTime = (dateStr: string) => {
  const d = new Date(dateStr);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

const isSameDate = (d1: Date, d2: Date) => {
    return d1.getDate() === d2.getDate() && 
           d1.getMonth() === d2.getMonth() && 
           d1.getFullYear() === d2.getFullYear();
};

// --- SUB-COMPONENTS ---

const EventModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  event?: Partial<CalendarEvent>;
  onSave: (e: CalendarEvent) => void;
  onDelete?: (id: string) => void;
}> = ({ isOpen, onClose, event, onSave, onDelete }) => {
  const [formData, setFormData] = useState<Partial<CalendarEvent>>({
    title: '',
    start: new Date().toISOString(),
    end: new Date(new Date().getTime() + 60 * 60 * 1000).toISOString(),
    provider: 'local',
    color: '#8B5CF6', // Default purple accent
    isAllDay: false,
    location: '',
    description: ''
  });

  useEffect(() => {
    if (event) {
       setFormData({ ...formData, ...event });
    }
  }, [event]);

  if (!isOpen) return null;

  const toInputString = (isoStr?: string) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    const offset = d.getTimezoneOffset() * 60000;
    return (new Date(d.getTime() - offset)).toISOString().slice(0, 16);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...formData,
      id: formData.id || Math.random().toString(36).substr(2, 9),
    } as CalendarEvent);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-end md:items-center justify-center md:p-4 animate-fade-in">
      <div className="bg-[#121212] w-full max-w-lg md:rounded-[24px] rounded-t-[24px] border-t md:border border-[#2A2A2A] shadow-2xl overflow-hidden animate-slide-up h-[90vh] md:h-auto md:max-h-[85vh] flex flex-col">
        <form onSubmit={handleSubmit} className="flex flex-col h-full">
          
          {/* Header */}
          <div className="p-6 border-b border-[#2A2A2A] flex justify-between items-center flex-shrink-0 bg-[#121212]">
             <button type="button" onClick={onClose} className="text-[#888] text-sm font-medium hover:text-white transition-colors">Cancel</button>
             <h2 className="text-lg font-bold text-white">{formData.id ? 'Edit Event' : 'New Event'}</h2>
             <button type="submit" className="text-white text-sm font-bold hover:text-mono-success transition-colors">Save</button>
          </div>

          {/* Scrollable Content */}
          <div className="p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1">
            {/* Title */}
            <div className="space-y-1">
              <input 
                autoFocus
                placeholder="Title"
                value={formData.title}
                onChange={e => setFormData({...formData, title: e.target.value})}
                className="w-full bg-transparent border-none p-0 text-3xl font-bold text-white placeholder-[#444] outline-none focus:ring-0"
                required
              />
            </div>

            {/* Time Section */}
            <div className="bg-[#1E1E1E] rounded-xl overflow-hidden space-y-[1px] border border-[#2A2A2A]">
               <div className="flex justify-between items-center p-4 bg-[#1E1E1E]">
                  <span className="text-white font-medium">Starts</span>
                  <input 
                    type="datetime-local"
                    value={toInputString(formData.start)}
                    onChange={e => setFormData({...formData, start: new Date(e.target.value).toISOString()})}
                    className="bg-transparent text-[#888] text-right outline-none focus:text-white transition-colors"
                  />
               </div>
               <div className="w-full h-[1px] bg-[#2A2A2A]"></div>
               <div className="flex justify-between items-center p-4 bg-[#1E1E1E]">
                  <span className="text-white font-medium">Ends</span>
                  <input 
                    type="datetime-local"
                    value={toInputString(formData.end)}
                    onChange={e => setFormData({...formData, end: new Date(e.target.value).toISOString()})}
                    className="bg-transparent text-[#888] text-right outline-none focus:text-white transition-colors"
                  />
               </div>
            </div>

            {/* Color Picker */}
            <div className="space-y-3">
                <label className="text-xs font-bold text-[#666] uppercase tracking-wider">Color</label>
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                   {['#8B5CF6', '#EC4899', '#F43F5E', '#F59E0B', '#10B981', '#3B82F6', '#6366F1'].map(c => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setFormData({...formData, color: c})}
                        className={`w-8 h-8 rounded-full flex-shrink-0 transition-transform ${formData.color === c ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'}`}
                        style={{ backgroundColor: c }}
                      />
                   ))}
                </div>
            </div>

            {/* Extra Fields */}
            <div className="bg-[#1E1E1E] rounded-xl overflow-hidden border border-[#2A2A2A] space-y-[1px]">
               <div className="p-4 flex items-center gap-3">
                  <MapPin size={20} className="text-[#666]" />
                  <input 
                     placeholder="Location"
                     value={formData.location}
                     onChange={e => setFormData({...formData, location: e.target.value})}
                     className="w-full bg-transparent text-white outline-none placeholder-[#444]"
                  />
               </div>
               <div className="w-full h-[1px] bg-[#2A2A2A]"></div>
               <div className="p-4">
                  <textarea 
                     placeholder="Notes"
                     value={formData.description}
                     onChange={e => setFormData({...formData, description: e.target.value})}
                     className="w-full bg-transparent text-white outline-none placeholder-[#444] h-24 resize-none"
                  />
               </div>
            </div>
            
            {formData.id && (
              <button 
                type="button" 
                onClick={() => onDelete && onDelete(formData.id!)}
                className="w-full py-3 text-red-500 font-medium bg-[#1E1E1E] rounded-xl border border-[#2A2A2A]"
              >
                Delete Event
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

const SyncModal: React.FC<{ isOpen: boolean; onClose: () => void; status: CalendarSyncStatus }> = ({ isOpen, onClose, status }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
       <div className="bg-[#1E1E1E] w-full max-w-md rounded-[24px] border border-[#2A2A2A] shadow-2xl p-6">
          <div className="flex justify-between items-center mb-6">
             <h2 className="text-xl font-bold text-white">Calendar Accounts</h2>
             <button onClick={onClose}><X size={20} className="text-[#666]" /></button>
          </div>
          
          <div className="space-y-3">
             {[
               { id: 'google', label: 'Google', icon: Globe, status: status.google, color: '#4285F4' },
               { id: 'apple', label: 'iCloud', icon: Server, status: status.apple, color: '#A3A3A3' },
               { id: 'notion', label: 'Notion', icon: Database, status: status.notion, color: '#FFFFFF' },
             ].map((provider) => (
               <div key={provider.id} className="flex items-center justify-between p-4 bg-[#121212] border border-[#2A2A2A] rounded-xl">
                  <div className="flex items-center gap-4">
                     <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: `${provider.color}20` }}>
                       <provider.icon size={16} style={{ color: provider.color }} />
                     </div>
                     <span className="font-bold text-white">{provider.label}</span>
                  </div>
                  <div className="relative">
                     <input type="checkbox" className="peer sr-only" checked={provider.status === 'connected'} readOnly />
                     <div className="w-11 h-6 bg-[#333] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#34D399]"></div>
                  </div>
               </div>
             ))}
          </div>
       </div>
    </div>
  );
};

// --- MAIN PAGE ---

export const CalendarPage: React.FC = () => {
  const [view, setView] = useState<CalendarViewType>('month');
  const [date, setDate] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Partial<CalendarEvent> | undefined>(undefined);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CalendarSyncStatus>({
    google: 'disconnected', apple: 'disconnected', notion: 'connected', lastSyncedAt: '10 mins ago'
  });

  // Scroll Refs
  const headerRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  
  const currentUser = auth.currentUser;

  // Current Time
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  // Load Events
  useEffect(() => {
    if (currentUser) {
      FirestoreService.fetchCalendarEvents(currentUser.uid).then(setEvents);
    }
  }, [currentUser]);

  // Handlers
  const handleSaveEvent = async (e: CalendarEvent) => {
    if (!currentUser) return;
    
    // Save to Firestore
    await FirestoreService.saveCalendarEvent(currentUser.uid, e);
    
    // Optimistic Update
    setEvents(prev => {
      const idx = prev.findIndex(ev => ev.id === e.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = e;
        return copy;
      }
      return [...prev, e];
    });
    
    setIsModalOpen(false);
  };

  const handleDeleteEvent = async (id: string) => {
    if (!currentUser) return;
    
    await FirestoreService.deleteCalendarEvent(currentUser.uid, id);
    setEvents(prev => prev.filter(e => e.id !== id));
    setIsModalOpen(false);
  };

  const goToToday = () => {
    setDate(new Date());
    if (view === 'year') setView('month');
  };

  // --- RENDERERS ---

  const renderHeader = () => {
    let title = '';
    let leftAction = null;

    if (view === 'year') {
      title = date.getFullYear().toString();
    } else if (view === 'month') {
      title = date.getFullYear().toString(); 
      leftAction = (
        <button onClick={() => setView('year')} className="flex items-center gap-1 text-[#E0E0E0] hover:text-white">
           <ChevronLeft size={20} /> <span className="text-lg font-bold">{date.getFullYear()}</span>
        </button>
      );
    } else if (view === 'day' || view === 'week') {
      leftAction = (
        <button onClick={() => setView('month')} className="flex items-center gap-1 text-[#E0E0E0] hover:text-white">
           <ChevronLeft size={20} /> <span className="text-lg font-bold">{MONTHS[date.getMonth()]}</span>
        </button>
      );
    }

    return (
      <div className="flex flex-col animate-fade-in flex-shrink-0">
         <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-2">
               {leftAction || <span className="text-2xl font-bold text-white ml-1">{title}</span>}
            </div>
            
            <div className="flex items-center gap-4">
               <button onClick={() => setSyncModalOpen(true)} className="text-[#E0E0E0] hover:text-white">
                 <MoreHorizontal size={24} />
               </button>
               <button onClick={() => { setSelectedEvent(undefined); setIsModalOpen(true); }} className="text-[#E0E0E0] hover:text-white">
                 <Plus size={28} />
               </button>
            </div>
         </div>
      </div>
    );
  };

  const renderYearView = () => {
    // Renders a density map for each month: 3 columns of months
    return (
      <div className="flex-1 overflow-y-auto p-6 animate-fade-in custom-scrollbar">
         <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-8 md:gap-y-4">
            {MONTHS.map((m, monthIdx) => {
              const eventsInMonth = events.filter(e => new Date(e.start).getMonth() === monthIdx && new Date(e.start).getFullYear() === date.getFullYear());
              
              // Calendar Metrics for Desktop Mini-View
              const daysInThisMonth = getDaysInMonth(date.getFullYear(), monthIdx);
              const startDay = getFirstDayOfMonth(date.getFullYear(), monthIdx);

              return (
                <div 
                  key={m} 
                  onClick={() => { setDate(new Date(date.getFullYear(), monthIdx, 1)); setView('month'); }}
                  className="cursor-pointer group flex flex-col"
                >
                   <h3 className="text-white font-bold text-lg mb-4 pl-1 group-hover:text-[#E0E0E0] transition-colors">{m}</h3>
                   
                   {/* Mobile: Abstract Density Visualization (Dots) */}
                   <div className="md:hidden flex justify-between px-1 h-24 block">
                      {Array.from({ length: 6 }).map((_, weekIdx) => (
                         <div key={weekIdx} className="flex flex-col justify-between h-full">
                            {Array.from({ length: 5 }).map((_, dayIdx) => {
                               const isActive = eventsInMonth.length > 0 && Math.random() > 0.7; 
                               return (
                                 <div 
                                   key={dayIdx} 
                                   className={`w-[2px] h-[2px] rounded-full ${isActive ? 'bg-red-500' : 'bg-[#333]'}`} 
                                 />
                               );
                            })}
                         </div>
                      ))}
                   </div>

                   {/* Desktop: Actual Mini Calendar (Numbers) */}
                   <div className="hidden md:grid grid-cols-7 gap-y-2 gap-x-1">
                      {/* Padding for start of month */}
                      {Array.from({ length: startDay }).map((_, i) => <div key={`pad-${i}`} />)}
                      
                      {/* Days */}
                      {Array.from({ length: daysInThisMonth }).map((_, i) => {
                         const d = i + 1;
                         const dateStr = `${date.getFullYear()}-${String(monthIdx + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
                         const hasEvents = eventsInMonth.some(e => e.start.startsWith(dateStr));
                         const isToday = isSameDate(new Date(date.getFullYear(), monthIdx, d), now);

                         return (
                           <div key={d} className={`
                             w-6 h-6 flex items-center justify-center text-[10px] rounded-full 
                             ${isToday ? 'bg-red-500 text-white font-bold' : ''}
                             ${!isToday && hasEvents ? 'text-white font-medium bg-white/10' : 'text-[#444]'}
                           `}>
                             {d}
                           </div>
                         );
                      })}
                   </div>
                </div>
              );
            })}
         </div>
      </div>
    );
  };

  const renderMonthView = () => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const startDay = getFirstDayOfMonth(year, month); 

    const days = [];
    for (let i = 0; i < startDay; i++) days.push(<div key={`pad-${i}`} className="border-t border-transparent md:border-[#1E1E1E]" />);

    for (let d = 1; d <= daysInMonth; d++) {
      const currentStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayEvents = events.filter(e => e.start.startsWith(currentStr));
      const isToday = isSameDate(new Date(year, month, d), now);
      const isSelected = isSameDate(new Date(year, month, d), date);

      days.push(
        <div 
          key={d} 
          onClick={() => { setDate(new Date(year, month, d)); setView('day'); }}
          className={`
            border-t border-[#1E1E1E] relative cursor-pointer group flex flex-col items-center pt-4
            min-h-[60px] md:min-h-0 md:h-full hover:bg-[#1E1E1E]/50 transition-colors
          `}
        >
           <div className={`w-8 h-8 flex items-center justify-center rounded-full text-sm md:text-base font-medium mb-1 transition-all ${isSelected ? 'bg-white text-black font-bold shadow-[0_0_10px_rgba(255,255,255,0.3)]' : isToday ? 'text-red-500 font-bold' : 'text-white'}`}>
             {d}
           </div>
           
           {/* Mobile: Dots */}
           <div className="md:hidden flex gap-1 flex-wrap justify-center px-2 mt-1">
              {dayEvents.slice(0, 4).map((ev, i) => (
                 <div key={i} className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full" style={{ backgroundColor: ev.color }} />
              ))}
           </div>

           {/* Desktop: Event Pills */}
           <div className="hidden md:flex flex-col gap-1 w-full px-2 mt-2">
              {dayEvents.slice(0, 3).map((ev) => (
                 <div key={ev.id} className="text-[10px] truncate px-1.5 py-0.5 rounded-sm bg-white/5 text-[#E0E0E0] border-l-2" style={{ borderLeftColor: ev.color }}>
                    {ev.title}
                 </div>
              ))}
              {dayEvents.length > 3 && <div className="text-[9px] text-[#666] px-1">+{dayEvents.length - 3} more</div>}
           </div>
        </div>
      );
    }

    return (
      <div className="flex-1 flex flex-col animate-slide-up overflow-hidden h-full">
         {/* Month Title (Big) */}
         <div className="px-6 pb-6 flex-shrink-0">
            <h1 className="text-4xl font-bold text-white tracking-tight">{MONTHS[date.getMonth()]}</h1>
         </div>

        <div className="grid grid-cols-7 mb-2 px-2 flex-shrink-0">
           {WEEK_DAYS.map((d, i) => <div key={i} className="text-center text-[11px] font-bold text-[#444] uppercase">{d}</div>)}
        </div>
        
        {/* Grid Container: Auto Rows Fr ensures vertical fill on desktop */}
        <div className="grid grid-cols-7 flex-1 content-start md:auto-rows-fr">
           {days}
        </div>
      </div>
    );
  };

  const renderWeekHeader = () => {
     // Calculate week start (Sunday)
     const currentDay = date.getDay(); // 0-6
     const weekStart = new Date(date);
     weekStart.setDate(date.getDate() - currentDay);

     const weekDays = [];
     for (let i=0; i<7; i++) {
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + i);
        const isSelected = isSameDate(d, date);
        const isToday = isSameDate(d, now);
        
        weekDays.push(
          <div 
            key={i} 
            onClick={() => setDate(d)}
            className="flex-1 flex flex-col items-center py-2 cursor-pointer group"
          >
             <span className="text-[10px] text-[#666] font-bold mb-2 uppercase">{WEEK_DAYS[i]}</span>
             <div className={`w-9 h-10 rounded-[12px] flex items-center justify-center text-sm font-bold transition-all ${isSelected ? 'bg-[#2A2A2A] text-white' : isToday ? 'text-red-500' : 'text-white hover:bg-[#1E1E1E]'}`}>
               {d.getDate()}
             </div>
          </div>
        );
     }
     return (
        <div className="flex justify-between items-center px-2 py-2 bg-[#000000] border-b border-[#1E1E1E] sticky top-0 z-20">
           {weekDays}
        </div>
     );
  };

  const renderTimeGrid = () => {
     const dayEvents = events.filter(e => {
        const start = new Date(e.start);
        return isSameDate(start, date) && !e.isAllDay;
     });

     return (
       <div className="flex-1 flex flex-col h-full relative animate-fade-in">
          {/* Persistent Week Strip */}
          {renderWeekHeader()}

          {/* Scrollable Timeline */}
          <div className="flex-1 overflow-y-auto relative custom-scrollbar bg-black" ref={bodyRef}>
             <div className="relative min-h-[1440px] w-full pt-4">
                
                {/* Current Time Indicator */}
                {isSameDate(date, now) && (
                   <div 
                     className="absolute w-full z-20 pointer-events-none flex items-center"
                     style={{ top: `${(now.getHours() * 60 + now.getMinutes())}px` }}
                   >
                      <div className="w-12 text-[10px] font-bold text-red-500 text-right pr-2">
                        {formatTime(now.toISOString())}
                      </div>
                      <div className="flex-1 h-[1px] bg-red-500 shadow-[0_0_4px_rgba(239,68,68,0.8)] relative">
                         <div className="absolute -left-[3px] -top-[3px] w-1.5 h-1.5 bg-red-500 rounded-full" />
                      </div>
                   </div>
                )}

                {/* Grid & Time Labels */}
                {Array.from({ length: 24 }).map((_, h) => (
                   <div key={h} className="flex h-[60px] relative group">
                      <div className="w-12 flex-shrink-0 text-right pr-3 -mt-2 text-[10px] font-medium text-[#444] relative">
                         {h !== 0 && (h > 12 ? `${h - 12} PM` : h === 12 ? '12 PM' : `${h} AM`)}
                      </div>
                      <div className="flex-1 border-t border-[#1E1E1E] relative h-full" onClick={() => {
                          const d = new Date(date); d.setHours(h,0,0,0);
                          setSelectedEvent({ start: d.toISOString(), end: new Date(d.getTime() + 3600000).toISOString() });
                          setIsModalOpen(true);
                      }}>
                      </div>
                   </div>
                ))}

                {/* Events Rendering */}
                {dayEvents.map(ev => {
                   const start = new Date(ev.start);
                   const end = new Date(ev.end);
                   const startMin = start.getHours() * 60 + start.getMinutes();
                   const durationMin = (end.getTime() - start.getTime()) / 1000 / 60;
                   
                   return (
                     <div
                       key={ev.id}
                       onClick={(e) => { e.stopPropagation(); setSelectedEvent(ev); setIsModalOpen(true); }}
                       className="absolute left-14 right-2 rounded-[6px] pl-3 py-2 cursor-pointer shadow-lg active:scale-[0.98] transition-all z-10 overflow-hidden flex flex-col border-l-2"
                       style={{
                          top: `${startMin + 2}px`,
                          height: `${Math.max(durationMin, 30) - 4}px`,
                          backgroundColor: '#161B22',
                          borderColor: ev.color
                       }}
                     >
                        <p className="text-[13px] font-bold text-white truncate leading-tight">{ev.title}</p>
                        <p className="text-[10px] text-[#888] truncate leading-tight mt-0.5">{formatTime(ev.start)} - {formatTime(ev.end)}</p>
                     </div>
                   );
                })}
             </div>
          </div>
       </div>
     );
  };

  return (
    <div className="h-[calc(100vh-64px)] md:h-screen flex flex-col bg-[#000000] text-white font-sans">
      {renderHeader()}
      
      {view === 'year' && renderYearView()}
      {view === 'month' && renderMonthView()}
      {(view === 'day' || view === 'week') && renderTimeGrid()}

      {/* Floating "Today" Button */}
      <div className="fixed bottom-6 right-6 z-30">
         <button 
           onClick={goToToday}
           className="bg-[#1E1E1E] border border-[#333] hover:border-white text-white px-5 py-2 rounded-full text-sm font-bold shadow-xl flex items-center gap-2 transition-all"
         >
            <span>Today</span>
         </button>
      </div>

      <EventModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        event={selectedEvent} 
        onSave={handleSaveEvent}
        onDelete={selectedEvent?.id ? handleDeleteEvent : undefined}
      />

      <SyncModal 
         isOpen={syncModalOpen}
         onClose={() => setSyncModalOpen(false)}
         status={syncStatus}
      />
    </div>
  );
};
