import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  fullWidth = false, 
  className = '', 
  ...props 
}) => {
  // Updated to font-display (Neue Montreal) and font-bold per design specs
  const baseStyles = "h-[48px] rounded-[14px] font-display font-bold text-[16px] transition-all duration-200 active:scale-95 flex items-center justify-center gap-2";
  
  const variants = {
    primary: "bg-white text-black shadow-lg shadow-white/10 hover:bg-gray-100",
    secondary: "bg-transparent border-[1.5px] border-white text-white hover:bg-white/10",
    ghost: "bg-transparent text-mono-text-secondary hover:text-white"
  };

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};