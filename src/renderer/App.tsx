// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Icon } from './components/ui/Icon';
import { AgentMode } from './features/agent/AgentMode';
import { DashboardMode } from './features/dashboard/DashboardMode';
import { SettingsPanel } from './features/settings/SettingsPanel';
import { ProfilePanel } from './features/profile/ProfilePanel';
import { THEME_PRESETS, USER_TIER_OPTIONS } from './lib/constants';

export default function App() {
  // mode: 'agent' | 'dashboard' | 'settings' | 'profile'
  const [mode, setMode] = useState('agent'); 
  const [theme, setTheme] = useState(() => localStorage.getItem('autopic.theme') || 'light');
  const [themeName, setThemeName] = useState(() => localStorage.getItem('autopic.themeName') || 'slate');
  const [language, setLanguage] = useState(() => localStorage.getItem('autopic.language') || 'zh-CN');
  const [userTier, setUserTier] = useState(() => localStorage.getItem('autopic.userTier') || 'pro');
  const [settingsInitialTab, setSettingsInitialTab] = useState('basic');
  const isDark = theme === 'dark';
  const activeTheme = THEME_PRESETS.find(preset => preset.id === themeName) || THEME_PRESETS[0];
  const isEnglish = language.startsWith('en');
  const currentTierLabel = USER_TIER_OPTIONS.find(tier => tier.value === userTier)?.[isEnglish ? 'en' : 'zh'] || 'Pro';
  const navLabels = {
    agent: isEnglish ? 'Agent' : 'Agent 模式',
    dashboard: isEnglish ? 'Workspace' : '工作台模式',
    settings: isEnglish ? 'Settings' : '设置',
  };

  const openSettings = (tab = 'basic') => {
    setSettingsInitialTab(tab);
    setMode('settings');
  };

  useEffect(() => {
    localStorage.setItem('autopic.theme', theme);
    localStorage.setItem('autopic.themeName', themeName);
    localStorage.setItem('autopic.language', language);
    localStorage.setItem('autopic.userTier', userTier);
  }, [theme, themeName, language, userTier]);

  return (
    <div
      className={`autopic-shell h-screen overflow-hidden font-sans flex flex-col selection:bg-zinc-900 selection:text-white transition-colors duration-300 ${isDark ? 'bg-[#09090b] text-zinc-100' : 'bg-zinc-50/30 text-zinc-900'}`}
      style={{
        '--accent': activeTheme.accent,
        '--accent-soft': activeTheme.soft,
        '--accent-border': activeTheme.border,
      }}
    >
      {/* 顶部导航 */}
      <header className={`h-16 border-b px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 z-20 sticky top-0 transition-colors duration-300 ${isDark ? 'bg-zinc-950 border-white/10' : 'bg-white border-zinc-200'}`}>
        <div className="flex items-center gap-3 lg:gap-4 cursor-pointer min-w-0" onClick={() => setMode('agent')}>
          <div className={`w-7 h-7 rounded-[4px] flex items-center justify-center shadow-sm ${isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white'}`}>
            <span className="font-bold font-serif text-[15px] leading-none">A</span>
          </div>
          <h1 className={`hidden sm:block font-semibold text-[17px] tracking-tight whitespace-nowrap ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>No996_Autopic</h1>
          <span className={`hidden lg:inline-flex whitespace-nowrap px-2 py-0.5 border text-[10px] font-bold rounded uppercase tracking-widest ml-1 ${isDark ? 'bg-white/10 border-white/10 text-zinc-300' : 'bg-zinc-100 border-zinc-200 text-zinc-600'}`}>Aiden V2.0</span>
        </div>

        <div className="flex items-center gap-3 lg:gap-6 min-w-0">
          {/* 模式切换 */}
          <div className={`flex items-center p-1 rounded-lg border ${isDark ? 'bg-white/5 border-white/10' : 'bg-zinc-100 border-zinc-200/60'}`}>
            <button 
              onClick={() => setMode('agent')}
              className={`flex items-center gap-2 px-3 lg:px-5 py-1.5 rounded-md text-sm font-medium transition-all duration-300 ${
                mode === 'agent' ? isDark ? 'bg-white text-zinc-950 shadow-sm' : 'bg-white text-zinc-900 shadow-sm border border-zinc-200/50' : isDark ? 'text-zinc-500 hover:text-zinc-200' : 'text-zinc-500 hover:text-zinc-700'
              }`}
            >
              <Icon name="message" className="w-4 h-4" /> <span className="hidden sm:inline">{navLabels.agent}</span>
            </button>
            <button 
              onClick={() => setMode('dashboard')}
              className={`flex items-center gap-2 px-3 lg:px-5 py-1.5 rounded-md text-sm font-medium transition-all duration-300 ${
                mode === 'dashboard' ? isDark ? 'bg-white text-zinc-950 shadow-sm' : 'bg-white text-zinc-900 shadow-sm border border-zinc-200/50' : isDark ? 'text-zinc-500 hover:text-zinc-200' : 'text-zinc-500 hover:text-zinc-700'
              }`}
            >
              <Icon name="layout" className="w-4 h-4" /> <span className="hidden sm:inline">{navLabels.dashboard}</span>
            </button>
          </div>

          {/* 辅助工具与个人中心 */}
          <div className={`flex items-center gap-3 lg:gap-4 border-l pl-3 lg:pl-6 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
            <span className={`hidden md:inline-flex px-3 py-1 rounded-full text-xs font-bold ${isDark ? 'bg-white/10 text-zinc-200' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`}>
              {currentTierLabel}
            </span>
            <button 
              onClick={() => openSettings('basic')}
              className={`transition-colors flex items-center gap-1.5 text-sm font-medium ${mode === 'settings' ? isDark ? 'text-white' : 'text-zinc-900' : isDark ? 'text-zinc-500 hover:text-zinc-200' : 'text-zinc-500 hover:text-zinc-900'}`}
            >
              <Icon name="settings" className="w-5 h-5" /> <span className="hidden sm:inline">{navLabels.settings}</span>
            </button>
            <div 
              onClick={() => setMode('profile')}
              className={`w-8 h-8 rounded-full font-serif font-medium text-sm flex items-center justify-center cursor-pointer transition-all duration-200 shadow-sm ${
                mode === 'profile' ? isDark ? 'bg-white text-zinc-950 border-2 border-white' : 'bg-zinc-100 text-zinc-900 border-2 border-zinc-900' : isDark ? 'bg-white/10 text-white border border-white/10' : 'bg-zinc-900 text-white border border-transparent'
              }`}
            >
              U
            </div>
          </div>
        </div>
      </header>

      {/* 路由视图挂载区 */}
      <main className="flex-1 min-h-0 overflow-hidden relative">
        <div key={mode} className="route-view h-full min-h-0">
          {mode === 'agent' && <AgentMode theme={theme} language={language} userTier={userTier} onOpenSettings={openSettings} />}
          {mode === 'dashboard' && <DashboardMode language={language} theme={theme} onOpenSettings={openSettings} />}
          {mode === 'settings' && (
            <div className={`h-[calc(100vh-64px)] min-h-0 overflow-y-auto ${isDark ? 'bg-[#09090b]' : 'bg-zinc-50/30'}`}>
              <SettingsPanel
                themeName={themeName}
                setThemeName={setThemeName}
                themePresets={THEME_PRESETS}
                theme={theme}
                setTheme={setTheme}
                language={language}
                setLanguage={setLanguage}
                userTier={userTier}
                setUserTier={setUserTier}
                initialTab={settingsInitialTab}
              />
            </div>
          )}
          {mode === 'profile' && (
            <div className={`h-full overflow-y-auto ${isDark ? 'bg-[#09090b]' : 'bg-zinc-50/30'}`}><ProfilePanel theme={theme} language={language} userTier={userTier} /></div>
          )}
        </div>
      </main>
    </div>
  );
}

