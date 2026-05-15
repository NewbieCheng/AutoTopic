// @ts-nocheck
import React from 'react';
import { Icon } from './Icon';

export const ToastStack = ({ toasts = [], isDark = false, onDismiss = () => {} }) => {
  if (!toasts.length) return null;
  return (
    <div className="fixed right-5 top-20 z-[70] flex w-[min(360px,calc(100vw-32px))] flex-col gap-2">
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg backdrop-blur ${
              isError
                ? isDark ? 'border-red-400/30 bg-red-950/90 text-red-100' : 'border-red-200 bg-white text-red-700'
                : isDark ? 'border-emerald-400/30 bg-zinc-950/90 text-emerald-100' : 'border-emerald-200 bg-white text-emerald-700'
            }`}
          >
            <Icon name={isError ? 'alert' : 'check'} className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1 leading-5">{toast.message}</div>
            <button onClick={() => onDismiss(toast.id)} className="rounded p-0.5 opacity-70 hover:opacity-100">
              <Icon name="close" className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
