// @ts-nocheck
import React, { useState } from 'react';
import { Icon } from './Icon';

export const SelectBox = ({ options, value, onChange, placeholder = "请选择", isDark = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find(opt => opt.value === value);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between border rounded-md px-4 py-2.5 text-sm focus:outline-none focus:ring-1 transition-all text-left shadow-sm ${
          isDark
            ? 'border-white/10 text-zinc-100 bg-white/5 hover:bg-white/10 focus:border-white/30 focus:ring-white/20'
            : 'border-zinc-200 text-zinc-800 bg-zinc-50 hover:bg-white focus:border-zinc-900 focus:ring-zinc-900'
        }`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <Icon name="chevronDown" className={`w-4 h-4 text-zinc-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      
      {isOpen && (
        <div className={`absolute z-50 w-full mt-1 border rounded-md shadow-lg py-1 max-h-60 overflow-auto animate-in fade-in slide-in-from-top-2 ${
          isDark ? 'bg-zinc-950 border-white/10 shadow-black/40' : 'bg-white border-zinc-200'
        }`}>
          {options.map((option) => (
            <div
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
              }}
              className={`px-4 py-2 text-sm cursor-pointer transition-colors ${
                value === option.value
                  ? isDark ? 'bg-white/10 text-zinc-100 font-medium' : 'bg-zinc-100 text-zinc-900 font-medium'
                  : isDark ? 'text-zinc-400 hover:bg-white/10 hover:text-zinc-100' : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
              }`}
            >
              {option.label}
            </div>
          ))}
        </div>
      )}
      
      {isOpen && <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)}></div>}
    </div>
  );
};
