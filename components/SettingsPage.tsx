
import React, { useState, useEffect } from 'react';
import { 
  User, Mail, Phone, Calendar, LogOut, Check, 
  Command, Cloud, Smartphone, MessageCircle, Bell, Globe, ChevronDown, X
} from 'lucide-react';
import * as FirestoreService from '../services/firestoreService';

import { Button } from './Button';
import { Input } from './Input';

interface SettingsPageProps {
  userId: string;
  onLogout: () => void;
  region: 'USA' | 'India';
  onRegionChange: (region: 'USA' | 'India') => void;
  onClose: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ userId, onLogout, region, onRegionChange, onClose }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  
  // Profile State
  const [profile, setProfile] = useState({
    fullName: '',
    email: '',
    phone: '',
    age: ''
  });

  // Integrations State
  const [integrations, setIntegrations] = useState({
    googleCalendar: false,
    appleCalendar: false,
    notionCalendar: false,
    emailSync: false
  });

  // Load from Firestore
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const userDoc = await FirestoreService.getUserDocument(userId);
        if (userDoc) {
          if (userDoc.profile) setProfile(userDoc.profile);
          if (userDoc.settings?.integrations) setIntegrations(userDoc.settings.integrations);
          // region is passed as prop and managed by App.tsx generally, but we could sync here too
        }
      } catch (err) {
        console.error("Failed to load settings", err);
      }
    };
    loadSettings();
  }, [userId]);

  const handleSaveProfile = async () => {
    setIsLoading(true);
    setMessage('');
    
    try {
      // Save all to Firestore
      await FirestoreService.updateUserDocument(userId, {
        profile,
        settings: {
          integrations
        }
      });
      
      setMessage('Profile updated successfully.');
      setTimeout(() => setMessage(''), 3000);
    } catch (e) {
      console.error(e);
      setMessage('Failed to save changes.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleIntegration = (key: keyof typeof integrations) => {
    const newVal = !integrations[key];
    const newIntegrations = { ...integrations, [key]: newVal };
    setIntegrations(newIntegrations);
    
    // Auto-save integration changes
    FirestoreService.updateUserDocument(userId, {
      settings: {
        integrations: newIntegrations
      }
    });
  };

  const testNotification = async () => {
    // SAFE CHECK: Prevents ReferenceError if Notification is not defined
    if (typeof Notification === 'undefined') {
      alert("This browser does not support notifications.");
      return;
    }
    
    if (Notification.permission !== 'granted') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        alert("Permission denied. Please enable notifications in browser settings.");
        return;
      }
    }

    new Notification("Test Alert", { body: "System notifications are active." });
    new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3').play();
  };

  return (
    <div className="animate-fade-in space-y-8 pb-32 max-w-3xl mx-auto">
      
      {/* Header */}
      <div className="flex justify-between items-start mb-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-display font-bold text-white">Settings</h1>
          <p className="text-mono-text-secondary text-sm font-body">Manage your personal preferences and connections.</p>
        </div>
        <button 
          onClick={onClose}
          className="p-2 text-[#666] hover:text-white transition-colors bg-[#1E1E1E] rounded-full border border-[#333] hover:bg-[#333]"
        >
           <X size={20} />
        </button>
      </div>

      {/* Section A: Profile */}
      <div className="bg-mono-card border border-mono-border rounded-[24px] p-6 md:p-8">
         <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
               <User size={20} className="text-white" />
            </div>
            <h2 className="text-xl font-display font-bold text-white">User Profile</h2>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="relative">
               <Input 
                  label="Full Name" 
                  value={profile.fullName} 
                  onChange={(e) => setProfile({...profile, fullName: e.target.value})}
                  placeholder="Enter your name"
                  className="pl-10 font-body"
               />
               <User size={18} className="absolute left-3 top-[38px] text-mono-text-tertiary" />
            </div>

            <div className="relative">
               <Input 
                  label="Email Address" 
                  value={profile.email} 
                  onChange={(e) => setProfile({...profile, email: e.target.value})}
                  placeholder="name@example.com"
                  className="pl-10 font-body"
               />
               <Mail size={18} className="absolute left-3 top-[38px] text-mono-text-tertiary" />
            </div>

            <div className="relative">
               <Input 
                  label="Phone Number" 
                  value={profile.phone} 
                  onChange={(e) => setProfile({...profile, phone: e.target.value})}
                  placeholder={region === 'USA' ? "+1 (555) 000-0000" : "+91 9876543210"}
                  className="pl-10 font-num"
               />
               <Phone size={18} className="absolute left-3 top-[38px] text-mono-text-tertiary" />
            </div>

            <div className="relative">
               <Input 
                  label="Age" 
                  type="number"
                  value={profile.age} 
                  onChange={(e) => setProfile({...profile, age: e.target.value})}
                  placeholder="25"
                  className="pl-10 font-num"
               />
               <Calendar size={18} className="absolute left-3 top-[38px] text-mono-text-tertiary" />
            </div>

            <div className="relative">
               <label className="text-mono-text-secondary text-sm font-medium font-body pl-1 mb-2 block">Region</label>
               <div className="relative">
                  <select 
                     value={region}
                     onChange={(e) => onRegionChange(e.target.value as 'USA' | 'India')}
                     className="w-full bg-mono-card border border-mono-border rounded-[14px] h-[50px] pl-10 pr-4 text-white focus:outline-none focus:border-white transition-colors appearance-none font-body"
                  >
                     <option value="USA">United States</option>
                     <option value="India">India</option>
                  </select>
                  <Globe size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-mono-text-tertiary" />
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-mono-text-tertiary pointer-events-none" size={16} />
               </div>
            </div>
         </div>

         <div className="mt-8 flex items-center justify-between">
            <p className="text-sm text-mono-success font-medium h-5 font-body">{message}</p>
            <Button onClick={handleSaveProfile} disabled={isLoading} className="w-full md:w-auto px-8 font-body">
               {isLoading ? 'Saving...' : 'Save Profile'}
            </Button>
         </div>
      </div>

      {/* Section B: Integrations */}
      <div className="bg-mono-card border border-mono-border rounded-[24px] p-6 md:p-8">
         <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
                <Cloud size={20} className="text-white" />
                </div>
                <h2 className="text-xl font-display font-bold text-white">Calendar Sync Hub</h2>
            </div>
            <button onClick={testNotification} className="text-[10px] bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-full border border-white/10 flex items-center gap-1 transition-colors font-body">
                <Bell size={12} /> Test Alert
            </button>
         </div>

         <div className="space-y-4">
            {/* Google */}
            <div className="flex items-center justify-between p-4 bg-[#121212] border border-mono-border rounded-xl hover:border-[#444] transition-colors">
               <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-[#4285F4]/20 flex items-center justify-center">
                     <Calendar size={20} className="text-[#4285F4]" />
                  </div>
                  <div>
                     <h3 className="font-bold font-body text-white">Google Calendar</h3>
                     <p className="text-xs text-mono-text-tertiary font-body">Direct link integration for tasks</p>
                  </div>
               </div>
               <Toggle checked={integrations.googleCalendar} onChange={() => toggleIntegration('googleCalendar')} />
            </div>

            {/* Apple */}
            <div className="flex items-center justify-between p-4 bg-[#121212] border border-mono-border rounded-xl hover:border-[#444] transition-colors">
               <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
                     <Smartphone size={20} className="text-white" />
                  </div>
                  <div>
                     <h3 className="font-bold font-body text-white">Apple Calendar</h3>
                     <p className="text-xs text-mono-text-tertiary font-body">Download .ics for reminders</p>
                  </div>
               </div>
               <Toggle checked={integrations.appleCalendar} onChange={() => toggleIntegration('appleCalendar')} />
            </div>

            {/* Notion */}
            <div className="flex items-center justify-between p-4 bg-[#121212] border border-mono-border rounded-xl hover:border-[#444] transition-colors">
               <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-white text-black flex items-center justify-center">
                     <Command size={20} />
                  </div>
                  <div>
                     <h3 className="font-bold font-body text-white">Notion Calendar</h3>
                     <p className="text-xs text-mono-text-tertiary font-body">Requires Google Calendar Sync</p>
                  </div>
               </div>
               <Toggle checked={integrations.notionCalendar} onChange={() => toggleIntegration('notionCalendar')} />
            </div>
         </div>
         
         <div className="mt-6 pt-6 border-t border-mono-border flex items-center gap-3">
            <div 
               onClick={() => toggleIntegration('emailSync')}
               className={`w-5 h-5 rounded border flex items-center justify-center cursor-pointer transition-colors ${integrations.emailSync ? 'bg-white border-white' : 'bg-transparent border-mono-text-tertiary'}`}
            >
               {integrations.emailSync && <Check size={14} className="text-black" />}
            </div>
            <label onClick={() => toggleIntegration('emailSync')} className="text-sm text-mono-text-secondary cursor-pointer select-none font-body">
               Sync daily reminders to <span className="text-white font-bold">{profile.email || 'your email'}</span>
            </label>
         </div>
      </div>

      {/* Section: Support */}
      <div className="bg-mono-card border border-mono-border rounded-[24px] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
         <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
               <MessageCircle size={20} className="text-white" />
            </div>
            <div>
               <h2 className="text-xl font-display font-bold text-white">Help & Support</h2>
               <p className="text-xs text-mono-text-tertiary font-body">Have questions or found a bug?</p>
            </div>
         </div>
         <Button variant="secondary" className="px-6 w-full md:w-auto font-body">Contact Support</Button>
      </div>

      {/* Section C: Danger Zone */}
      <div className="border border-mono-error/30 bg-mono-error/5 rounded-[24px] p-6 md:p-8">
         <div className="flex items-center justify-between">
            <div>
               <h2 className="text-xl font-display font-bold text-mono-error mb-1">Account Actions</h2>
               <p className="text-xs text-mono-error/60 font-body">Sign out of your active session</p>
            </div>
            <button 
               onClick={onLogout}
               className="flex items-center gap-2 px-6 py-3 bg-mono-error/10 hover:bg-mono-error/20 text-mono-error rounded-xl font-bold transition-colors border border-mono-error/20 font-body"
            >
               <LogOut size={18} />
               Sign Out
            </button>
         </div>
      </div>

      {/* Footer */}
      <footer className="mt-12 pt-8 border-t border-mono-border flex flex-col items-center text-center">
        <p className="text-xs text-mono-text-tertiary font-num mb-3">Thrivio v1.5</p>
        <div className="flex items-center gap-6 mb-4 font-body">
           <button className="text-xs text-mono-text-secondary hover:text-white transition-colors">Privacy Policy</button>
           <button className="text-xs text-mono-text-secondary hover:text-white transition-colors">Terms of Service</button>
        </div>
        <p className="text-[10px] text-[#333] font-body">© {new Date().getFullYear()} Thrivio Inc. All rights reserved.</p>
      </footer>
    </div>
  );
};

const Toggle = ({ checked, onChange }: { checked: boolean, onChange: () => void }) => (
  <button 
    onClick={onChange}
    className={`w-12 h-7 rounded-full relative transition-colors duration-200 ${checked ? 'bg-white' : 'bg-[#333]'}`}
  >
    <div className={`absolute top-1 w-5 h-5 rounded-full bg-black shadow-sm transition-all duration-200 ${checked ? 'left-6' : 'left-1'}`} />
  </button>
);
