import React, { useState } from 'react';
import { Eye, EyeOff, Check, ArrowRight, Lock, Mail } from 'lucide-react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  setPersistence, 
  browserLocalPersistence, 
  browserSessionPersistence 
} from 'firebase/auth';
import { auth } from '../services/firebase';
import { Button } from './Button';

interface LoginPageProps {
  onLoginSuccess: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Handle Remember Me
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);

      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      onLoginSuccess();
    } catch (err: any) {
      console.error("Auth Error:", err);
      
      let msg = err.message;
      // Explicitly handle invalid-credential which is common but has a vague default message
      if (err.code === 'auth/invalid-credential' || (msg && msg.includes('invalid-credential'))) {
        msg = "Incorrect email or password.";
      } else if (msg) {
        // Clean up other error messages
        msg = msg
          .replace('Firebase: ', '')
          .replace('Error (auth/', '')
          .replace(').', '')
          .replace(/-/g, ' ');
        msg = msg.charAt(0).toUpperCase() + msg.slice(1);
      } else {
        msg = "An unknown error occurred.";
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-mono-bg flex items-center justify-center p-4 animate-fade-in">
      <div className="w-full max-w-md bg-mono-card border border-mono-border rounded-[24px] p-8 shadow-2xl">
        
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white text-black mb-4">
            <span className="font-display font-bold text-xl">T</span>
          </div>
          <h1 className="font-display text-4xl font-bold text-white mb-2 tracking-tight">
            {isSignUp ? 'Create Account' : 'Welcome Back'}
          </h1>
          <p className="text-mono-text-tertiary text-sm font-body">
            {isSignUp ? 'Start your focus journey today' : 'Enter your details to access your space'}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs text-center font-body">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1">
            <label className="text-xs font-bold text-mono-text-secondary uppercase tracking-wider ml-1 font-body">Email</label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-mono-text-tertiary">
                <Mail size={18} />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#121212] border border-mono-border rounded-xl py-3.5 pl-11 pr-4 text-white placeholder-mono-text-tertiary focus:border-white focus:outline-none transition-colors font-body"
                placeholder="name@example.com"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-mono-text-secondary uppercase tracking-wider ml-1 font-body">Password</label>
            <div className="relative">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 text-mono-text-tertiary">
                <Lock size={18} />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#121212] border border-mono-border rounded-xl py-3.5 pl-11 pr-12 text-white placeholder-mono-text-tertiary focus:border-white focus:outline-none transition-colors font-body"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-mono-text-tertiary hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer group">
              <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${rememberMe ? 'bg-white border-white' : 'bg-transparent border-mono-text-tertiary group-hover:border-white'}`}>
                {rememberMe && <Check size={12} className="text-black stroke-[3px]" />}
              </div>
              <input 
                type="checkbox" 
                className="hidden" 
                checked={rememberMe} 
                onChange={(e) => setRememberMe(e.target.checked)} 
              />
              <span className="text-sm text-mono-text-secondary group-hover:text-white transition-colors font-body">Remember me</span>
            </label>
            
            {!isSignUp && (
              <button type="button" className="text-sm text-mono-text-tertiary hover:text-white transition-colors font-body">
                Forgot Password?
              </button>
            )}
          </div>

          <Button fullWidth type="submit" disabled={loading} className="font-body font-bold">
            {loading ? (
               <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
            ) : (
               <span className="flex items-center gap-2">
                 {isSignUp ? 'Create Account' : 'Sign In'} <ArrowRight size={16} />
               </span>
            )}
          </Button>
        </form>

        <p className="text-center mt-8 text-sm text-mono-text-tertiary font-body">
          {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button 
            onClick={() => { setIsSignUp(!isSignUp); setError(''); }}
            className="text-white font-bold hover:underline ml-1"
          >
            {isSignUp ? 'Sign In' : 'Sign Up'}
          </button>
        </p>
      </div>
    </div>
  );
}