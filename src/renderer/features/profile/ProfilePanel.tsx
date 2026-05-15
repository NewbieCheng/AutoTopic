// @ts-nocheck
import React from 'react';
import { Icon } from '../../components/ui/Icon';

export const ProfilePanel = ({ theme = 'light', language = 'zh-CN', userTier = 'pro' }) => {
  const isDark = theme === 'dark';
  const isEnglish = language.startsWith('en');
  const tierLabel = userTier === 'admin' ? (isEnglish ? 'Admin' : '管理员') : userTier === 'trial' ? (isEnglish ? 'Trial' : '试用') : 'Pro';

  return (
    <div className={`profile-panel ${isDark ? 'profile-panel-dark text-zinc-100' : 'text-zinc-900'} max-w-3xl mx-auto p-6 sm:p-12 animate-in fade-in`}>
      <div className={`flex flex-wrap items-center gap-8 mb-12 p-8 border rounded-2xl shadow-sm relative overflow-hidden ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
        <div className="absolute top-0 right-0 p-4">
           <span className="bg-[var(--accent)] text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">{tierLabel} Plan Active</span>
        </div>
        <div className={`w-24 h-24 border rounded-full flex items-center justify-center text-4xl font-serif ${isDark ? 'bg-white/5 border-white/10 text-zinc-500' : 'bg-zinc-100 border-zinc-200 text-zinc-400'}`}>U</div>
        <div>
          <h2 className={`text-3xl font-semibold tracking-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>User_Creator</h2>
          <p className={`text-sm mt-2 flex items-center gap-2 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
            {isEnglish ? 'No996 team · ' : '今天不加班团队 · '}{tierLabel} <span className={`w-1 h-1 rounded-full ${isDark ? 'bg-zinc-600' : 'bg-zinc-300'}`}></span> {isEnglish ? 'Joined 2025.10' : '加入于 2025.10'}
          </p>
        </div>
      </div>

      <h3 className={`text-sm font-bold mb-5 uppercase tracking-widest ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Monthly resource usage' : '本月资源消耗统计'}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-10">
        <div className={`border p-6 rounded-xl transition-colors ${isDark ? 'border-white/10 bg-white/5 hover:border-white/20' : 'border-zinc-200 bg-white hover:border-zinc-300'}`}>
          <div className="text-xs text-zinc-500 uppercase tracking-wider mb-4 flex items-center gap-2"><Icon name="bot" className="w-4 h-4"/> {isEnglish ? 'AI quota' : 'AI 生成额度'}</div>
          <div className="flex items-baseline gap-2 mb-3">
             <span className={`text-4xl font-light tracking-tighter ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>124</span>
             <span className="text-sm text-zinc-500">/ 500 {isEnglish ? 'runs' : '次'}</span>
          </div>
          <div className={`w-full h-1 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-zinc-100'}`}>
             <div className="bg-[var(--accent)] h-full" style={{width: '25%'}}></div>
          </div>
        </div>
        
        <div className={`border p-6 rounded-xl transition-colors ${isDark ? 'border-white/10 bg-white/5 hover:border-white/20' : 'border-zinc-200 bg-white hover:border-zinc-300'}`}>
          <div className="text-xs text-zinc-500 uppercase tracking-wider mb-4 flex items-center gap-2"><Icon name="database" className="w-4 h-4"/> {isEnglish ? 'Collection calls' : '抓取数据调用量'}</div>
          <div className="flex items-baseline gap-2 mb-3">
             <span className={`text-4xl font-light tracking-tighter ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>1.2K</span>
             <span className="text-sm text-zinc-500">/ 10K {isEnglish ? 'items' : '条'}</span>
          </div>
          <div className={`w-full h-1 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-zinc-100'}`}>
             <div className="bg-blue-600 h-full" style={{width: '12%'}}></div>
          </div>
        </div>

        <div className={`border p-6 rounded-xl transition-colors ${isDark ? 'border-white/10 bg-white/5 hover:border-white/20' : 'border-zinc-200 bg-white hover:border-zinc-300'}`}>
          <div className="text-xs text-zinc-500 uppercase tracking-wider mb-4 flex items-center gap-2"><Icon name="monitor" className="w-4 h-4"/> {isEnglish ? 'Active monitors' : '活跃监控任务'}</div>
          <div className={`text-4xl font-light tracking-tighter mb-3 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>3 <span className="text-base font-normal text-zinc-500">{isEnglish ? 'tasks' : '个任务'}</span></div>
          <div className="text-xs font-medium text-green-600 flex items-center gap-1.5"><Icon name="check" className="w-3 h-3"/> {isEnglish ? 'Monitoring healthy' : '监控状态健康'}</div>
        </div>
      </div>

      <div className={`border-t pt-8 flex justify-end ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
         <button className={`px-6 py-2.5 border rounded-md text-sm font-medium transition-colors ${isDark ? 'border-red-400/30 text-red-300 hover:bg-red-400/10' : 'border-red-200 text-red-600 hover:bg-red-50'}`}>
           {isEnglish ? 'Sign out safely' : '安全退出账号'}
         </button>
      </div>
    </div>
  );
};
