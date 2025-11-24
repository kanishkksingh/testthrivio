import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export const Input: React.FC<InputProps> = ({ label, className = '', ...props }) => {
  return (
    <div className="flex flex-col gap-2 w-full">
      {/* Label uses font-body (Söhne) */}
      {label && <label className="text-mono-text-secondary text-sm font-body font-medium pl-1">{label}</label>}
      <input
        className={`
          bg-mono-card 
          border border-mono-border 
          rounded-[14px] 
          h-[50px] 
          px-4 
          text-white 
          placeholder-[#777777] 
          focus:outline-none focus:border-white 
          transition-colors
          font-body
          ${className}
        `}
        {...props}
      />
    </div>
  );
};