// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { SelectBox } from '../../components/ui/SelectBox';
import { LANGUAGE_OPTIONS, THEME_PRESETS, USER_TIER_OPTIONS } from '../../lib/constants';
import { getXhsApi } from '../../lib/xhsApi';

export const SettingsPanel = ({
  themeName = 'slate',
  setThemeName = () => {},
  themePresets = THEME_PRESETS,
  theme = 'light',
  setTheme = () => {},
  language = 'zh-CN',
  setLanguage = () => {},
  userTier = 'pro',
  setUserTier = () => {},
  initialTab = 'basic',
}) => {
  // 支持配置多个AI引擎，预设多种兼容 OpenAI 的模型（如 DeepSeek 等）
  const [settingsTab, setSettingsTab] = useState(initialTab);
  const [configs, setConfigs] = useState([
    { id: '1', name: 'OpenAI (GPT-4o)', provider: 'custom_openai', baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o' },
    { id: '2', name: 'DeepSeek (V3-Chat)', provider: 'custom_openai', baseUrl: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat' },
    { id: '3', name: 'DeepSeek (R1-Reasoning)', provider: 'custom_openai', baseUrl: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-reasoner' },
    { id: '4', name: 'Anthropic (Claude-3.5)', provider: 'custom_anthropic', baseUrl: 'https://api.anthropic.com', apiKey: '', model: 'claude-3-5-sonnet' }
  ]);
  const [activeId, setActiveId] = useState('1');
  const [smartRouting, setSmartRouting] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceMode, setVoiceMode] = useState('voice');
  const [voiceLanguage, setVoiceLanguage] = useState('en-US');
  const [voiceProvider, setVoiceProvider] = useState('openai-tts');
  const [voiceName, setVoiceName] = useState('alloy');
  const [speechRate, setSpeechRate] = useState(1);
  const [externalAccess, setExternalAccess] = useState({
    cli: true,
    mcp: true,
    http: false,
    requireToken: true,
  });
  const [feishuSync, setFeishuSync] = useState({
    enabled: true,
    appToken: '',
    tableId: '',
    mode: 'twoWay',
  });
  const [scheduledTasks, setScheduledTasks] = useState([
    { id: 'morning', name: '每日热点采集', cadence: '每天 09:30', target: '小红书 / 抖音 / 全网热榜', enabled: true },
    { id: 'weekly', name: '周报复盘生成', cadence: '每周五 18:00', target: '飞书多维表格 + 报告', enabled: true },
    { id: 'monitor', name: '评论巡检值守', cadence: '每 30 分钟', target: '已发布内容评论区', enabled: false },
  ]);
  const [xhsAccounts, setXhsAccounts] = useState([]);
  const [xhsCookie, setXhsCookie] = useState('');
  const [xhsStatus, setXhsStatus] = useState('');
  const [xhsError, setXhsError] = useState('');
  const [xhsBusy, setXhsBusy] = useState(false);

  const activeConfig = configs.find(c => c.id === activeId) || configs[0];
  const activeTheme = themePresets.find(theme => theme.id === themeName) || themePresets[0];
  const isEnglish = language.startsWith('en');
  const isDark = theme === 'dark';
  const textFor = (value) => value?.[language] || value?.['en-US'] || value?.['zh-CN'] || value;

  useEffect(() => {
    setSettingsTab(initialTab);
  }, [initialTab]);

  const refreshXhsAccounts = async () => {
    try {
      const payload = await getXhsApi().listAccounts();
      setXhsAccounts(payload?.items || []);
    } catch (error) {
      setXhsError(error?.message || String(error));
    }
  };

  useEffect(() => {
    refreshXhsAccounts();
  }, []);

  const importXhsCookie = async () => {
    if (!xhsCookie.trim()) return;
    setXhsBusy(true);
    setXhsError('');
    setXhsStatus('');
    try {
      await getXhsApi().importCookie({ platform: 'xhs', sub_type: 'pc', cookie_string: xhsCookie });
      setXhsCookie('');
      setXhsStatus(isEnglish ? 'Xiaohongshu cookie imported.' : '小红书 Cookie 已导入。');
      await refreshXhsAccounts();
    } catch (error) {
      setXhsError(error?.message || String(error));
    } finally {
      setXhsBusy(false);
    }
  };

  const checkXhsAccount = async (accountId) => {
    setXhsBusy(true);
    setXhsError('');
    setXhsStatus('');
    try {
      await getXhsApi().checkAccount(accountId);
      setXhsStatus(isEnglish ? 'Account status checked.' : '账号状态已检查。');
      await refreshXhsAccounts();
    } catch (error) {
      setXhsError(error?.message || String(error));
    } finally {
      setXhsBusy(false);
    }
  };

  const updateConfig = (key, value) => {
    setConfigs(configs.map(c => c.id === activeId ? { ...c, [key]: value } : c));
  };
  
  const handleAddConfig = () => {
    const newId = Date.now().toString();
    setConfigs([...configs, { id: newId, name: '新建自定义引擎', provider: 'custom_openai', baseUrl: '', apiKey: '', model: '' }]);
    setActiveId(newId);
  };

  const handleDeleteConfig = () => {
    if (configs.length <= 1) return;
    const newConfigs = configs.filter(c => c.id !== activeId);
    setConfigs(newConfigs);
    setActiveId(newConfigs[0].id);
  };

  const providerOptions = [
    { value: 'custom_openai', label: 'OpenAI 兼容协议' },
    { value: 'custom_anthropic', label: 'Anthropic 兼容协议' },
  ];

  const voiceLanguageOptions = [
    { value: 'en-US', label: 'English (US)' },
    { value: 'en-GB', label: 'English (UK)' },
    { value: 'zh-CN', label: '中文普通话' },
    { value: 'auto', label: '自动识别 / Auto' },
  ];

  const voiceModeOptions = [
    { value: 'text', label: '文字优先' },
    { value: 'voice', label: '语音优先' },
    { value: 'auto', label: '自动切换' },
  ];

  const voiceProviderOptions = [
    { value: 'openai-tts', label: 'OpenAI TTS / Realtime' },
    { value: 'browser-speech', label: 'Browser Speech API' },
    { value: 'custom-tts', label: 'Custom TTS Endpoint' },
  ];

  const voiceNameOptions = [
    { value: 'alloy', label: 'Alloy - Neutral English' },
    { value: 'verse', label: 'Verse - Warm English' },
    { value: 'nova', label: 'Nova - Bright Bilingual' },
    { value: 'local-default', label: 'System Default Voice' },
  ];
  const settingsTabs = [
    { id: 'basic', label: isEnglish ? 'Basic' : '基本设置', icon: 'settings' },
    { id: 'social', label: isEnglish ? 'Social media' : '社交媒体设置', icon: 'database' },
    { id: 'models', label: isEnglish ? 'Models' : '大模型设置', icon: 'bot' },
    { id: 'integrations', label: isEnglish ? 'External calls' : '外部调用', icon: 'mcp' },
    { id: 'tasks', label: isEnglish ? 'Scheduled tasks' : '定时任务', icon: 'monitor' },
    { id: 'voice', label: isEnglish ? 'Voice' : '语音设置', icon: 'mic' },
  ];

  const toggleExternalAccess = (key) => {
    setExternalAccess(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleScheduledTask = (id) => {
    setScheduledTasks(prev => prev.map(task => task.id === id ? { ...task, enabled: !task.enabled } : task));
  };

  return (
    <div className={`settings-panel ${isDark ? 'settings-panel-dark' : ''} min-h-full max-w-5xl mx-auto p-12 pb-24 animate-in fade-in space-y-8 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
      <header className={`border-b pb-5 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
        <h2 className={`text-2xl font-semibold tracking-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'System and Integration Settings' : '系统与接口设置'}</h2>
        <p className={`text-sm mt-2 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Manage preferences, social authorization, model engines, and voice capabilities.' : '管理基础偏好、社交媒体授权、模型引擎与语音能力。'}</p>
      </header>

      <div className={`flex flex-wrap gap-2 border rounded-xl p-1 shadow-sm ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
        {settingsTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setSettingsTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              settingsTab === tab.id ? isDark ? 'bg-white text-zinc-950 shadow-sm' : 'bg-[var(--accent-soft)] text-[var(--accent)] shadow-sm' : isDark ? 'text-zinc-400 hover:text-zinc-100 hover:bg-white/10' : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
            }`}
          >
            <Icon name={tab.icon} className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div key={settingsTab} className="tab-view grid grid-cols-2 gap-10">
        {settingsTab === 'basic' && (
          <section className="col-span-2 space-y-6">
            <h3 className={`text-sm font-bold uppercase tracking-widest flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}><Icon name="settings" className="w-4 h-4"/> {isEnglish ? 'Basic Settings' : '基本设置'}</h3>
            <div className="grid grid-cols-2 gap-6">
              <div className={`border rounded-xl p-6 shadow-sm space-y-5 ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
                <div>
                  <span className={`block text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Language and appearance' : '语言与外观'}</span>
                  <span className={`block text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Switch interface language, theme mode, and membership label.' : '切换当前界面语言、明暗模式和用户等级显示名称。'}</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">{isEnglish ? 'Language' : '当前语言'}</label>
                    <SelectBox
                      options={LANGUAGE_OPTIONS}
                      value={language}
                      onChange={setLanguage}
                      isDark={isDark}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">{isEnglish ? 'Mode' : '界面模式'}</label>
                    <div className={`grid grid-cols-2 gap-1 border rounded-lg p-1 ${isDark ? 'bg-white/5 border-white/10' : 'bg-zinc-100 border-zinc-200'}`}>
                      {[
                        { value: 'light', label: isEnglish ? 'Light' : '白天' },
                        { value: 'dark', label: isEnglish ? 'Dark' : '夜间' },
                      ].map(option => (
                        <button
                          key={option.value}
                          onClick={() => setTheme(option.value)}
                          className={`px-3 py-2 rounded-md text-xs font-medium transition-all ${theme === option.value ? isDark ? 'bg-white text-zinc-950 shadow-sm' : 'bg-white text-zinc-900 shadow-sm' : isDark ? 'text-zinc-400 hover:text-zinc-100' : 'text-zinc-500 hover:text-zinc-900'}`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">{isEnglish ? 'Membership label' : '用户等级展示'}</label>
                  <SelectBox
                    options={USER_TIER_OPTIONS.map(tier => ({ value: tier.value, label: isEnglish ? tier.en : tier.zh }))}
                    value={userTier}
                    onChange={setUserTier}
                    isDark={isDark}
                  />
                </div>
              </div>
              <div className={`border rounded-xl p-6 shadow-sm space-y-5 ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
                <div>
                  <span className={`block text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Accent theme' : '主题配色'}</span>
                  <span className={`block text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Accent colors apply to buttons, progress, tags, focus states, and status highlights.' : '当前主题色会作用到按钮、进度、标签、输入框焦点和状态强调。'}</span>
                </div>
                <div className="grid grid-cols-5 gap-3">
                  {themePresets.map(theme => (
                    <button
                      key={theme.id}
                      onClick={() => setThemeName(theme.id)}
                      className={`group rounded-xl border p-3 text-left transition-all ${themeName === theme.id ? isDark ? 'border-white bg-white/10' : 'border-[var(--accent)] bg-[var(--accent-soft)]' : isDark ? 'border-white/10 hover:border-white/30 bg-white/5' : 'border-zinc-200 hover:border-zinc-300 bg-white'}`}
                    >
                      <span className="block w-full h-8 rounded-lg mb-2" style={{ background: theme.accent }}></span>
                      <span className={`block text-[11px] font-medium truncate ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>{textFor(theme.label)}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className={`border rounded-xl p-6 shadow-sm space-y-5 col-span-2 ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
                <div>
                  <span className={`block text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Account and membership' : '账户与等级'}</span>
                  <span className={`block text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Composer shows the membership label in the selected language.' : 'Composer 右侧展示语言对应的等级名称，不再展示 custom 或 IDE 上下文。'}</span>
                </div>
                <div className={`flex items-center justify-between rounded-xl border p-4 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-100 bg-zinc-50'}`}>
                  <div>
                    <span className={`block text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>User_Creator</span>
                    <span className="block text-xs text-zinc-500 mt-1">{isEnglish ? 'Current tier: ' : '当前等级：'}{USER_TIER_OPTIONS.find(tier => tier.value === userTier)?.[isEnglish ? 'en' : 'zh'] || 'Pro'}</span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[var(--accent)] text-white text-xs font-bold">{USER_TIER_OPTIONS.find(tier => tier.value === userTier)?.[isEnglish ? 'en' : 'zh'] || 'Pro'}</span>
                </div>
              </div>
              <div className={`border rounded-xl p-6 shadow-sm space-y-5 col-span-2 ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <h4 className={`text-sm font-semibold flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
                      <Icon name="database" className="w-4 h-4" /> {isEnglish ? 'Collection resource sync' : '采集资源同步设置'}
                    </h4>
                    <p className={`text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      {isEnglish ? 'Currently supports Feishu Bitable. More sync targets will be added later.' : '目前支持飞书多维表格，后续可扩展更多同步目标。'}
                    </p>
                  </div>
                  <button
                    onClick={() => setFeishuSync(prev => ({ ...prev, enabled: !prev.enabled }))}
                    className={`shrink-0 inline-flex h-7 w-[72px] items-center rounded-full border px-1 transition-all ${feishuSync.enabled ? isDark ? 'border-sky-400/40 bg-sky-400/15 text-sky-200' : 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]' : isDark ? 'border-white/10 bg-white/5 text-zinc-500' : 'border-zinc-200 bg-zinc-100 text-zinc-500'}`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider">{feishuSync.enabled ? 'ON' : 'OFF'}</span>
                    <span className={`ml-auto block h-5 w-5 rounded-full shadow-sm ${feishuSync.enabled ? isDark ? 'bg-sky-300' : 'bg-[var(--accent)]' : isDark ? 'bg-zinc-600' : 'bg-white'}`}></span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`text-[10px] font-bold uppercase tracking-wider rounded-full border px-2.5 py-1 ${isDark ? 'border-sky-400/30 bg-sky-400/10 text-sky-200' : 'border-blue-200 bg-blue-50 text-blue-700'}`}>Feishu</span>
                  {['Notion', 'Airtable', 'Google Sheets'].map(target => (
                    <span key={target} className={`text-[10px] font-bold uppercase tracking-wider rounded-full border px-2.5 py-1 ${isDark ? 'border-white/10 bg-white/5 text-zinc-500' : 'border-zinc-200 bg-zinc-50 text-zinc-400'}`}>{isEnglish ? 'Later' : '后续'} · {target}</span>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">Feishu App Token</label>
                    <input value={feishuSync.appToken} onChange={(e) => setFeishuSync(prev => ({ ...prev, appToken: e.target.value }))} placeholder="app_token..." className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm text-zinc-800 bg-white focus:outline-none focus:border-zinc-900 shadow-sm transition-colors" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">Bitable Table ID</label>
                    <input value={feishuSync.tableId} onChange={(e) => setFeishuSync(prev => ({ ...prev, tableId: e.target.value }))} placeholder="tbl..." className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm text-zinc-800 bg-white focus:outline-none focus:border-zinc-900 shadow-sm transition-colors" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">{isEnglish ? 'Sync mode' : '同步模式'}</label>
                    <SelectBox
                      options={[
                        { value: 'pushOnly', label: isEnglish ? 'Push only' : '仅推送' },
                        { value: 'twoWay', label: isEnglish ? 'Two-way sync' : '双向同步' },
                        { value: 'manual', label: isEnglish ? 'Manual review' : '人工审核' },
                      ]}
                      value={feishuSync.mode}
                      onChange={(value) => setFeishuSync(prev => ({ ...prev, mode: value }))}
                      isDark={isDark}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {settingsTab === 'models' && (
        <>
        {/* API 设置 */}
        <section className="space-y-6">
          <div className="flex justify-between items-end">
            <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-widest flex items-center gap-2"><Icon name="bot" className="w-4 h-4"/> 模型引擎配置</h3>
            <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 cursor-pointer hover:text-zinc-900 transition-colors">
              <input type="checkbox" checked={smartRouting} onChange={(e)=>setSmartRouting(e.target.checked)} className="accent-zinc-900 w-3.5 h-3.5"/>
              启用智能切换 (故障转移)
            </label>
          </div>
          <div className="border border-zinc-200 rounded-xl p-6 bg-white shadow-sm space-y-5">
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-medium text-zinc-700">当前编辑配置</label>
                <button onClick={handleAddConfig} className="text-[10px] text-blue-600 hover:text-blue-800 font-medium">新增配置 +</button>
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <SelectBox 
                    options={configs.map(c => ({ value: c.id, label: c.name + (c.id === activeId ? ' (当前)' : '') }))} 
                    value={activeId} 
                    onChange={setActiveId} 
                    isDark={isDark}
                  />
                </div>
                {configs.length > 1 && (
                  <button onClick={handleDeleteConfig} className="px-3 border border-zinc-200 rounded-md text-zinc-400 hover:text-red-500 hover:border-red-200 hover:bg-red-50 transition-colors" title="删除此配置">
                    <Icon name="trash" className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-zinc-100">
              <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">配置名称别名</label>
              <input type="text" value={activeConfig.name} onChange={(e) => updateConfig('name', e.target.value)} placeholder="例如: 核心推理引擎 DeepSeek" className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm text-zinc-800 bg-white focus:outline-none focus:border-zinc-900 shadow-sm transition-colors" />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-2">服务协议类型</label>
              <SelectBox 
                options={providerOptions} 
                value={activeConfig.provider} 
                onChange={(v) => updateConfig('provider', v)} 
                isDark={isDark}
              />
            </div>

            <div className="animate-in fade-in slide-in-from-top-2 space-y-5 border-l-2 border-zinc-900 pl-4 ml-1">
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">Base URL</label>
                <input type="text" value={activeConfig.baseUrl} onChange={(e) => updateConfig('baseUrl', e.target.value)} placeholder={activeConfig.provider === 'custom_openai' ? "例如: https://api.deepseek.com/v1" : "例如: https://api.anthropic.com"} className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm text-zinc-800 bg-white focus:outline-none focus:border-zinc-900 shadow-sm transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">模型名称 (Model ID)</label>
                <input type="text" value={activeConfig.model} onChange={(e) => updateConfig('model', e.target.value)} placeholder={activeConfig.provider === 'custom_openai' ? "例如: deepseek-chat, deepseek-reasoner, gpt-4o" : "例如: claude-3-5-sonnet-20240620"} className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm text-zinc-800 bg-white focus:outline-none focus:border-zinc-900 shadow-sm transition-colors" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-2">API Key</label>
              <input type="password" value={activeConfig.apiKey} onChange={(e) => updateConfig('apiKey', e.target.value)} placeholder="sk-..." className="w-full border border-zinc-200 rounded-md px-4 py-2.5 text-sm text-zinc-800 bg-zinc-50 font-mono focus:outline-none focus:border-zinc-900 focus:bg-white shadow-sm transition-colors" />
            </div>
            
            <div className="pt-2 border-t border-zinc-100 flex justify-between items-center">
              <button className="text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors">测试连接状态 →</button>
              <button className="px-4 py-2 bg-zinc-900 text-white text-xs font-medium rounded hover:bg-zinc-800 transition-colors shadow-sm">保存所有引擎</button>
            </div>
          </div>
        </section>
        </>
        )}

        {settingsTab === 'social' && (
        <section className="col-span-2 space-y-6">
          <h3 className={`text-sm font-bold uppercase tracking-widest flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}><Icon name="database" className="w-4 h-4"/> {isEnglish ? 'Social Authorization and Security' : '社交平台授权与安全'}</h3>
          {(xhsError || xhsStatus) && (
            <div className={`rounded-lg border px-4 py-3 text-sm ${xhsError ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
              {xhsError || xhsStatus}
            </div>
          )}
          <div className={`border rounded-xl shadow-sm divide-y ${isDark ? 'border-white/10 bg-white/5 divide-white/10' : 'border-zinc-200 bg-white divide-zinc-100'}`}>
            <div className="p-5 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <span className={`block text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Xiaohongshu PC Account' : '小红书 PC 账号'}</span>
                  <span className="block text-xs text-zinc-500 mt-0.5">{isEnglish ? 'Used for note collection, comment crawling, and the local content library.' : '用于笔记采集、评论抓取与本地内容库。'}</span>
                </div>
                <button onClick={refreshXhsAccounts} className={`px-4 py-1.5 rounded text-xs font-medium transition-colors ${isDark ? 'bg-white/10 text-zinc-200 hover:bg-white/15' : 'bg-zinc-900 text-white hover:bg-zinc-800'}`}>{isEnglish ? 'Refresh' : '刷新'}</button>
              </div>
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
                <textarea
                  value={xhsCookie}
                  onChange={(event) => setXhsCookie(event.target.value)}
                  placeholder={isEnglish ? 'Paste Xiaohongshu PC cookie string' : '粘贴小红书 PC Cookie 字符串'}
                  className={`min-h-24 w-full rounded-md border px-3 py-2 text-sm focus:outline-none ${isDark ? 'bg-black/20 border-white/10 text-zinc-100 placeholder:text-zinc-500 focus:border-white/30' : 'bg-white border-zinc-200 text-zinc-900 focus:border-zinc-900'}`}
                />
                <button
                  onClick={importXhsCookie}
                  disabled={xhsBusy || !xhsCookie.trim()}
                  className="px-4 py-2 bg-zinc-900 text-white rounded text-xs font-medium hover:bg-zinc-800 transition-colors disabled:opacity-50"
                >
                  {isEnglish ? 'Import Cookie' : '导入 Cookie'}
                </button>
              </div>
              <div className="space-y-2">
                {xhsAccounts.map(account => (
                  <div key={account.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-zinc-50'}`}>
                    <div>
                      <span className={`block text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{account.nickname || `Account ${account.id}`}</span>
                      <span className="block text-xs text-zinc-500">{account.sub_type} · {account.status}{account.status_message ? ` · ${account.status_message}` : ''}</span>
                    </div>
                    <button onClick={() => checkXhsAccount(account.id)} disabled={xhsBusy} className={`px-3 py-1.5 rounded border text-xs font-medium disabled:opacity-50 ${isDark ? 'border-white/10 text-zinc-300 hover:bg-white/10' : 'border-zinc-200 text-zinc-600 hover:bg-white'}`}>{isEnglish ? 'Check' : '检查'}</button>
                  </div>
                ))}
                {!xhsAccounts.length && <div className="text-sm text-zinc-500">{isEnglish ? 'No Xiaohongshu account imported.' : '尚未导入小红书账号。'}</div>}
              </div>
            </div>
            <div className="flex items-center justify-between p-5">
              <div>
                <span className={`block text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Douyin Open Platform' : '抖音开放平台'}</span>
                <span className="block text-xs text-zinc-500 mt-0.5">{isEnglish ? 'Supports video drafts and data monitoring' : '支持视频草稿箱与数据监控'}</span>
              </div>
              <button className="px-4 py-1.5 bg-zinc-900 text-white rounded text-xs font-medium hover:bg-zinc-800 transition-colors">{isEnglish ? 'Authorize' : '去授权'}</button>
            </div>
            <div className="flex items-center justify-between p-5">
              <div>
                <span className={`block text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Bilibili Open API' : 'Bilibili 开放接口'}</span>
                <span className="block text-xs text-zinc-500 mt-0.5">{isEnglish ? 'Token not configured' : '尚未配置 Token'}</span>
              </div>
              <button className="px-4 py-1.5 border border-zinc-200 text-zinc-600 rounded text-xs font-medium hover:bg-zinc-50">{isEnglish ? 'Configure' : '去配置'}</button>
            </div>
          </div>
        </section>
        )}

        {settingsTab === 'tasks' && (
        <section className="col-span-2 space-y-6">
          <div className="flex items-end justify-between">
            <div>
              <h3 className={`text-sm font-bold uppercase tracking-widest flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
                <Icon name="monitor" className="w-4 h-4" /> {isEnglish ? 'Scheduled Tasks' : '定时任务'}
              </h3>
              <p className={`text-xs mt-2 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Run collection, monitoring, and reports on a fixed cadence.' : '按固定节奏执行采集、监控与复盘报告。'}</p>
            </div>
            <button className={`px-4 py-2 rounded-lg text-xs font-medium ${isDark ? 'bg-white text-zinc-950 hover:bg-zinc-200' : 'bg-zinc-900 text-white hover:bg-zinc-800'}`}>
              {isEnglish ? 'Create task' : '新建任务'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4">
            {scheduledTasks.map(task => (
              <div key={task.id} className={`border rounded-xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4 ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h4 className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{task.name}</h4>
                    <span className={`text-[10px] font-bold uppercase tracking-wider rounded-full px-2 py-0.5 ${task.enabled ? isDark ? 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/20' : 'bg-emerald-50 text-emerald-700 border border-emerald-200' : isDark ? 'bg-white/5 text-zinc-500 border border-white/10' : 'bg-zinc-100 text-zinc-500 border border-zinc-200'}`}>{task.enabled ? (isEnglish ? 'Active' : '运行中') : (isEnglish ? 'Paused' : '已暂停')}</span>
                  </div>
                  <p className={`text-xs mt-2 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{task.cadence} · {task.target}</p>
                </div>
                <div className="flex items-center gap-3">
                  <button className={`px-3 py-1.5 rounded-md border text-xs font-medium ${isDark ? 'border-white/10 text-zinc-300 hover:bg-white/10' : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'}`}>{isEnglish ? 'Edit' : '编辑'}</button>
                  <button
                    onClick={() => toggleScheduledTask(task.id)}
                    className={`inline-flex h-7 w-[72px] items-center rounded-full border px-1 transition-all ${task.enabled ? isDark ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200' : 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]' : isDark ? 'border-white/10 bg-white/5 text-zinc-500' : 'border-zinc-200 bg-zinc-100 text-zinc-500'}`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider">{task.enabled ? 'ON' : 'OFF'}</span>
                    <span className={`ml-auto block h-5 w-5 rounded-full shadow-sm ${task.enabled ? isDark ? 'bg-emerald-300' : 'bg-[var(--accent)]' : isDark ? 'bg-zinc-600' : 'bg-white'}`}></span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
        )}

        {settingsTab === 'voice' && (
        <section className="col-span-2 space-y-6">
          <div className="flex items-end justify-between border-t border-zinc-200 pt-8">
            <div>
              <h3 className="text-sm font-bold text-zinc-900 uppercase tracking-widest flex items-center gap-2">
                <Icon name="mic" className="w-4 h-4"/> 语音设置 / Voice
              </h3>
              <p className="text-xs text-zinc-500 mt-2">配置 Agent 语音输入、英文识别与脚本朗读偏好。</p>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-zinc-600 cursor-pointer hover:text-zinc-900 transition-colors">
              <input type="checkbox" checked={voiceEnabled} onChange={(e)=>setVoiceEnabled(e.target.checked)} className="accent-zinc-900 w-3.5 h-3.5"/>
              启用语音交互
            </label>
          </div>

          <div className="grid grid-cols-3 gap-6">
            <div className="border border-zinc-200 rounded-xl p-5 bg-white shadow-sm space-y-4">
              <div>
                <span className="block text-xs font-semibold text-zinc-900 uppercase tracking-wider mb-3">Interaction Mode</span>
                <div className="grid grid-cols-3 gap-1 bg-zinc-100 border border-zinc-200 rounded-lg p-1">
                  {voiceModeOptions.map(option => (
                    <button
                      key={option.value}
                      onClick={() => setVoiceMode(option.value)}
                      className={`px-2 py-1.5 rounded-md text-[11px] font-medium transition-all ${
                        voiceMode === option.value ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 uppercase tracking-wider">Input Language</span>
                <span className={`text-[10px] border px-2 py-0.5 rounded-full ${
                  voiceMode === 'text' ? 'bg-zinc-50 border-zinc-100 text-zinc-500' : 'bg-blue-50 border-blue-100 text-blue-700'
                }`}>{voiceMode === 'text' ? 'Text Mode' : 'English Ready'}</span>
              </div>
              <SelectBox 
                options={voiceLanguageOptions} 
                value={voiceLanguage} 
                onChange={setVoiceLanguage} 
                isDark={isDark}
              />
              <div className="bg-zinc-50 border border-zinc-100 rounded-lg p-3">
                <p className="text-[11px] text-zinc-500 uppercase tracking-wider mb-1">Recognition Sample</p>
                <p className="text-sm text-zinc-800 font-medium">
                  {voiceLanguage.startsWith('en') ? 'Help me create three content ideas for my business.' : '帮我生成 3 个适合我业务的选题。'}
                </p>
              </div>
            </div>

            <div className="border border-zinc-200 rounded-xl p-5 bg-white shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Icon name="volume" className="w-4 h-4 text-zinc-500" />
                <span className="text-xs font-semibold text-zinc-900 uppercase tracking-wider">Voice Output</span>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">TTS Provider</label>
                <SelectBox 
                  options={voiceProviderOptions} 
                  value={voiceProvider} 
                  onChange={setVoiceProvider} 
                  isDark={isDark}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">Voice</label>
                <SelectBox 
                  options={voiceNameOptions} 
                  value={voiceName} 
                  onChange={setVoiceName} 
                  isDark={isDark}
                />
              </div>
            </div>

            <div className="border border-zinc-200 rounded-xl p-5 bg-white shadow-sm space-y-5">
              <div>
                <span className="block text-xs font-semibold text-zinc-900 uppercase tracking-wider">Speech Speed</span>
                <span className="block text-[11px] text-zinc-500 mt-1">当前语速 {speechRate.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min="0.7"
                max="1.3"
                step="0.1"
                value={speechRate}
                onChange={(e) => setSpeechRate(Number(e.target.value))}
                className="w-full accent-zinc-900"
              />
              <div className="grid grid-cols-3 gap-2 text-[10px] text-zinc-400 uppercase tracking-wider">
                <span>Slow</span>
                <span className="text-center">Natural</span>
                <span className="text-right">Fast</span>
              </div>
              <button
                disabled={!voiceEnabled || voiceMode === 'text'}
                className={`w-full px-4 py-2.5 rounded-md text-xs font-medium transition-colors ${
                  voiceEnabled && voiceMode !== 'text' ? 'bg-zinc-900 text-white hover:bg-zinc-800' : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                }`}
              >
                {voiceMode === 'text' ? 'Voice Disabled In Text Mode' : 'Test English Voice'}
              </button>
            </div>
          </div>
        </section>
        )}

        {settingsTab === 'integrations' && (
        <section className="col-span-2 space-y-6">
          <div className="flex items-end justify-between">
            <div>
              <h3 className={`text-sm font-bold uppercase tracking-widest flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
                <Icon name="mcp" className="w-4 h-4"/> {isEnglish ? 'External Agent Access' : '外部 Agent 调用'}
              </h3>
              <p className={`text-xs mt-2 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                {isEnglish ? 'Expose Autopic through CLI, MCP, and HTTP so other AI tools can call research, creation, and export workflows.' : '通过 CLI、MCP 与 HTTP 暴露 Autopic 能力，方便其他 AI 工具调用选题、创作与导出流程。'}
              </p>
            </div>
            <label className={`flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${isDark ? 'text-zinc-300 hover:text-zinc-100' : 'text-zinc-600 hover:text-zinc-900'}`}>
              <input type="checkbox" checked={externalAccess.requireToken} onChange={() => toggleExternalAccess('requireToken')} className="accent-zinc-900 w-3.5 h-3.5"/>
              {isEnglish ? 'Require local token' : '要求本地访问令牌'}
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[
              {
                key: 'cli',
                title: 'CLI',
                desc: isEnglish ? 'Command line entry for scripts and AI coding tools.' : '供脚本、IDE Agent 和 AI 编程工具调用的命令行入口。',
                command: 'autopic run -p "帮我分析今天的内容选题"',
              },
              {
                key: 'mcp',
                title: 'MCP',
                desc: isEnglish ? 'Model Context Protocol server for tool-calling agents.' : '面向支持工具调用的 Agent 的 MCP 服务。',
                command: 'autopic mcp',
              },
              {
                key: 'http',
                title: 'HTTP/HTTPS API',
                desc: isEnglish ? 'Local HTTPS-compatible endpoint for browser extensions or remote bridges.' : '供浏览器插件、自动化桥接或远程服务使用的本地 HTTP/HTTPS 端点。',
                command: 'POST https://127.0.0.1:4731/v1/research',
              },
            ].map(item => (
              <div key={item.key} className={`border rounded-xl p-5 shadow-sm space-y-4 ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className={`block text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{item.title}</span>
                    <span className={`block text-xs leading-relaxed mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{item.desc}</span>
                  </div>
                  <button
                    onClick={() => toggleExternalAccess(item.key)}
                    className={`shrink-0 inline-flex h-7 w-[72px] items-center rounded-full border px-1 transition-all ${
                      externalAccess[item.key]
                        ? isDark ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200 shadow-[0_0_0_1px_rgba(52,211,153,0.12)]' : 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : isDark ? 'border-white/10 bg-white/5 text-zinc-500' : 'border-zinc-200 bg-zinc-100 text-zinc-500'
                    }`}
                    aria-label={`${item.title} ${externalAccess[item.key] ? 'enabled' : 'disabled'}`}
                  >
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${externalAccess[item.key] ? 'opacity-100' : 'opacity-70'}`}>
                      {externalAccess[item.key] ? 'ON' : 'OFF'}
                    </span>
                    <span className={`ml-auto block h-5 w-5 rounded-full shadow-sm transition-colors ${
                      externalAccess[item.key]
                        ? isDark ? 'bg-emerald-300' : 'bg-[var(--accent)]'
                        : isDark ? 'bg-zinc-600' : 'bg-white'
                    }`}></span>
                  </button>
                </div>
                <code className={`block min-h-[74px] rounded-lg border p-3 text-xs font-mono leading-relaxed break-all ${isDark ? 'border-white/10 bg-black/30 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-700'}`}>
                  {item.command}
                </code>
              </div>
            ))}
          </div>

          <div className={`border rounded-xl p-6 shadow-sm ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <h4 className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Tool contracts' : '工具调用契约'}</h4>
                <p className={`text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Keep output JSON stable for external agents.' : '对外输出保持统一 JSON，便于外部 Agent 稳定解析。'}</p>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${isDark ? 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/20' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>{isEnglish ? 'Ready' : '已就绪'}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {['autopic.research', 'autopic.create', 'autopic.export'].map(tool => (
                <div key={tool} className={`rounded-lg border px-4 py-3 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-100 bg-zinc-50'}`}>
                  <span className={`block text-xs font-mono ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>{tool}</span>
                  <span className="block text-[11px] text-zinc-500 mt-1">runId · topics · drafts · artifacts</span>
                </div>
              ))}
            </div>
          </div>
        </section>
        )}
      </div>
    </div>
  );
};
