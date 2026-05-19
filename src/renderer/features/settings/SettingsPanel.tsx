// @ts-nocheck
import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Icon } from '../../components/ui/Icon';
import { SelectBox } from '../../components/ui/SelectBox';
import { LANGUAGE_OPTIONS, THEME_PRESETS, USER_TIER_OPTIONS } from '../../lib/constants';
import { getActiveModelConfig, loadModelSettings, saveModelSettings } from '../../lib/modelSettings';
import { getXhsApi } from '../../lib/xhsApi';
import { DEFAULT_XHS_SAFETY_SETTINGS, loadXhsSafetySettings, saveXhsSafetySettings } from '../../lib/xhsSafety';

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
  const [modelSettings, setModelSettings] = useState(() => loadModelSettings());
  const [editingId, setEditingId] = useState(() => loadModelSettings().activeId);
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
  const [xhsQrSession, setXhsQrSession] = useState(null);
  const [xhsQrImage, setXhsQrImage] = useState('');
  const [xhsQrMessage, setXhsQrMessage] = useState('');
  const [deleteAccountTarget, setDeleteAccountTarget] = useState(null);
  const [xhsBindMethod, setXhsBindMethod] = useState('phone');
  const [xhsPhone, setXhsPhone] = useState('');
  const [xhsPhoneCode, setXhsPhoneCode] = useState('');
  const [xhsPhoneSession, setXhsPhoneSession] = useState(null);
  const [xhsSafetySettings, setXhsSafetySettings] = useState(() => loadXhsSafetySettings());
  const [xhsAccountExpanded, setXhsAccountExpanded] = useState(false);
  const [xhsSafetyExpanded, setXhsSafetyExpanded] = useState(false);
  const [modelTestBusy, setModelTestBusy] = useState(false);
  const [modelTestError, setModelTestError] = useState('');
  const [modelTestStatus, setModelTestStatus] = useState('');

  const { configs, activeId, smartRouting } = modelSettings;
  const activeConfig = configs.find((config) => config.id === editingId) || getActiveModelConfig(modelSettings) || configs[0];
  const activeTheme = themePresets.find(theme => theme.id === themeName) || themePresets[0];
  const isEnglish = language.startsWith('en');
  const isDark = theme === 'dark';
  const textFor = (value) => value?.[language] || value?.['en-US'] || value?.['zh-CN'] || value;

  useEffect(() => {
    setSettingsTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const onModelSettingsChanged = (event) => setModelSettings(event.detail || loadModelSettings());
    window.addEventListener('autopic:modelSettingsChanged', onModelSettingsChanged);
    return () => window.removeEventListener('autopic:modelSettingsChanged', onModelSettingsChanged);
  }, []);

  useEffect(() => {
    if (!configs.some((config) => config.id === editingId)) {
      setEditingId(activeId || configs[0]?.id || '');
    }
  }, [configs, editingId, activeId]);

  const refreshXhsAccounts = async () => {
    setXhsError('');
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

  useEffect(() => {
    if (!xhsQrSession?.qr_url) {
      setXhsQrImage('');
      return;
    }
    QRCode.toDataURL(xhsQrSession.qr_url, { width: 264, margin: 2, color: { dark: '#111111', light: '#ffffff' } })
      .then(setXhsQrImage)
      .catch((error) => setXhsError(error?.message || String(error)));
  }, [xhsQrSession?.qr_url]);

  useEffect(() => {
    if (!xhsQrSession?.qr_id || !xhsQrSession?.code || !xhsQrSession?.cookies) return;
    let cancelled = false;
    const timer = window.setInterval(async () => {
      try {
        const result = await getXhsApi().checkQrLogin({ qr_id: xhsQrSession.qr_id, code: xhsQrSession.code, cookies: xhsQrSession.cookies });
        if (cancelled) return;
        setXhsQrMessage(result.message || (isEnglish ? 'Waiting for confirmation...' : '等待手机确认...'));
        setXhsQrSession((current) => current ? { ...current, cookies: result.cookies || current.cookies } : current);
        if (result.success) {
          window.clearInterval(timer);
          try {
            const account = await getXhsApi().importCookie({ platform: 'xhs', sub_type: 'pc', cookie_string: result.cookies || xhsQrSession.cookies });
            if (cancelled) return;
            setXhsQrSession(null);
            setXhsQrMessage('');
            setXhsStatus(isEnglish ? 'QR login complete. Account is active.' : '扫码登录完成，账号可用。');
            await refreshXhsAccounts();
          } catch (error) {
            if (cancelled) return;
            setXhsError(error?.message || String(error));
            setXhsQrMessage(error?.message || String(error));
          }
        } else if (result.status === 'verified_invalid') {
          setXhsError(result.message || (isEnglish ? 'QR confirmed, but the cookie is not usable.' : '扫码已确认，但 Cookie 不可用。'));
        }
      } catch (error) {
        if (!cancelled) {
          setXhsQrMessage(error?.message || String(error));
          setXhsError(error?.message || String(error));
        }
      }
    }, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [xhsQrSession?.qr_id, xhsQrSession?.code]);

  const importXhsCookie = async () => {
    if (!xhsCookie.trim()) return;
    setXhsBusy(true);
    setXhsError('');
    setXhsStatus('');
    try {
      await getXhsApi().importCookie({ platform: 'xhs', sub_type: 'pc', cookie_string: xhsCookie });
      setXhsCookie('');
      setXhsBindMethod(null);
      setXhsStatus(isEnglish ? 'Xiaohongshu cookie imported.' : '小红书 Cookie 已导入。');
      await refreshXhsAccounts();
    } catch (error) {
      setXhsError(error?.message || String(error));
    } finally {
      setXhsBusy(false);
    }
  };

  const sendXhsPhoneCode = async () => {
    if (!xhsPhone.trim()) return;
    setXhsBusy(true);
    setXhsError('');
    setXhsStatus('');
    try {
      const result = await getXhsApi().sendPhoneCode({ phone: xhsPhone.trim() });
      if (result?.success === false) throw new Error(result.message || (isEnglish ? 'Failed to send code.' : '验证码发送失败。'));
      setXhsPhoneSession(result);
      setXhsStatus(result?.message || (isEnglish ? 'Verification code sent.' : '验证码已发送。'));
    } catch (error) {
      setXhsError(error?.message || String(error));
    } finally {
      setXhsBusy(false);
    }
  };

  const confirmXhsPhoneLogin = async () => {
    if (!xhsPhone.trim() || !xhsPhoneCode.trim()) return;
    setXhsBusy(true);
    setXhsError('');
    setXhsStatus('');
    try {
      await getXhsApi().confirmPhoneLogin({ phone: xhsPhone.trim(), code: xhsPhoneCode.trim(), cookies: xhsPhoneSession?.cookies || {} });
      setXhsPhone('');
      setXhsPhoneCode('');
      setXhsPhoneSession(null);
      setXhsStatus(isEnglish ? 'Phone login complete. Account is active.' : '手机号登录完成，账号可用。');
      await refreshXhsAccounts();
    } catch (error) {
      setXhsError(error?.message || String(error));
    } finally {
      setXhsBusy(false);
    }
  };

  const startXhsQrLogin = async () => {
    setXhsBusy(true);
    setXhsError('');
    setXhsStatus('');
    try {
      const session = await getXhsApi().startQrLogin();
      setXhsQrMessage(isEnglish ? 'Scan with Xiaohongshu mobile app.' : '请使用小红书手机端扫码。');
      setXhsQrSession(session);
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

  const deleteXhsAccount = async (accountId) => {
    setXhsBusy(true);
    setXhsError('');
    setXhsStatus('');
    try {
      await getXhsApi().deleteAccount(accountId);
      setXhsAccounts((items) => items.filter((item) => item.id !== accountId));
      setDeleteAccountTarget(null);
      setXhsStatus(isEnglish ? 'Account removed.' : '账号已移除。');
      await refreshXhsAccounts();
    } catch (error) {
      setXhsError(error?.message || String(error));
    } finally {
      setXhsBusy(false);
    }
  };

  const updateConfig = (key, value) => {
    setModelSettings((current) => saveModelSettings({
      ...current,
      configs: current.configs.map((config) => config.id === editingId ? { ...config, [key]: value } : config)
    }));
  };

  const updateXhsSafetySettings = (patch) => {
    setXhsSafetySettings(saveXhsSafetySettings({ ...xhsSafetySettings, ...patch }));
  };

  const testModelConnection = async () => {
    if (!activeConfig) return;
    setModelTestBusy(true);
    setModelTestError('');
    setModelTestStatus('');
    try {
      const payload = {
        provider: activeConfig.provider,
        baseUrl: activeConfig.baseUrl,
        apiKey: activeConfig.apiKey,
        model: activeConfig.model
      };
      let result;
      try {
        result = await getXhsApi().testModelConnection(payload);
      } catch (error) {
        const message = error?.message || String(error);
        if (/not found|failed to fetch|networkerror/i.test(message)) {
          result = await testModelConnectionInBrowser(payload);
        } else {
          throw error;
        }
      }
      setModelTestStatus(`${result?.message || '连接成功。'}${result?.latency_ms ? ` ${result.latency_ms} ms` : ''}`);
    } catch (error) {
      setModelTestError(error?.message || String(error));
    } finally {
      setModelTestBusy(false);
    }
  };

  const resetXhsSafetySettings = () => {
    setXhsSafetySettings(saveXhsSafetySettings(DEFAULT_XHS_SAFETY_SETTINGS));
  };
  
  const handleAddConfig = () => {
    const newId = Date.now().toString();
    setModelSettings((current) => saveModelSettings({
      ...current,
      configs: [...current.configs, { id: newId, name: '新建自定义引擎', provider: 'custom_openai', baseUrl: '', apiKey: '', model: '' }],
    }));
    setEditingId(newId);
  };

  const handleDeleteConfig = () => {
    if (configs.length <= 1) return;
    const newConfigs = configs.filter(c => c.id !== editingId);
    const nextDefaultId = activeId === editingId ? newConfigs[0].id : activeId;
    setModelSettings((current) => saveModelSettings({ ...current, configs: newConfigs, activeId: nextDefaultId }));
    setEditingId(newConfigs[0].id);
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
              <input
                type="checkbox"
                checked={smartRouting}
                onChange={(e)=>setModelSettings((current) => saveModelSettings({ ...current, smartRouting: e.target.checked }))}
                className="accent-zinc-900 w-3.5 h-3.5"
              />
              启用智能切换 (故障转移)
            </label>
          </div>
          {(modelTestError || modelTestStatus) && (
            <div className={`rounded-lg border px-4 py-3 text-sm ${modelTestError ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
              {modelTestError || modelTestStatus}
            </div>
          )}
          <div className="border border-zinc-200 rounded-xl p-6 bg-white shadow-sm space-y-5">
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-medium text-zinc-700">当前编辑配置</label>
                <button onClick={handleAddConfig} className="text-[10px] text-blue-600 hover:text-blue-800 font-medium">新增配置 +</button>
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <SelectBox 
                    options={configs.map(c => ({ value: c.id, label: c.name + (c.id === activeId ? ' (默认)' : '') }))} 
                    value={editingId} 
                    onChange={setEditingId} 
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

            <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 text-sm text-zinc-700">
              <div>
                <div className="font-medium text-zinc-900">默认洞察模型</div>
                <div className="mt-1 text-xs text-zinc-500">分析与选题会直接使用当前默认模型，不在洞察页重复切换。</div>
              </div>
              <button
                onClick={() => setModelSettings((current) => saveModelSettings({ ...current, activeId: activeConfig.id }))}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${activeId === activeConfig.id ? 'bg-zinc-900 text-white' : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100'}`}
              >
                {activeId === activeConfig.id ? '当前默认' : '设为默认'}
              </button>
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
                <input type="text" value={activeConfig.baseUrl} onChange={(e) => updateConfig('baseUrl', e.target.value)} placeholder={activeConfig.provider === 'custom_openai' ? "例如: https://api.deepseek.com" : "例如: https://api.anthropic.com"} className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm text-zinc-800 bg-white focus:outline-none focus:border-zinc-900 shadow-sm transition-colors" />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">模型名称 (Model ID)</label>
                <input type="text" value={activeConfig.model} onChange={(e) => updateConfig('model', e.target.value)} placeholder={activeConfig.provider === 'custom_openai' ? "例如: deepseek-v4-flash, deepseek-v4-pro, gpt-5.2" : "例如: claude-sonnet-4-20250514"} className="w-full border border-zinc-200 rounded-md px-3 py-2 text-sm text-zinc-800 bg-white focus:outline-none focus:border-zinc-900 shadow-sm transition-colors" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-2">API Key</label>
              <input type="password" value={activeConfig.apiKey} onChange={(e) => updateConfig('apiKey', e.target.value)} placeholder="sk-..." className="w-full border border-zinc-200 rounded-md px-4 py-2.5 text-sm text-zinc-800 bg-zinc-50 font-mono focus:outline-none focus:border-zinc-900 focus:bg-white shadow-sm transition-colors" />
            </div>
            
            <div className="pt-2 border-t border-zinc-100 flex justify-between items-center">
              <button onClick={testModelConnection} disabled={modelTestBusy} className="text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors disabled:opacity-50">
                {modelTestBusy ? '测试中...' : '测试连接状态 →'}
              </button>
              <button
                onClick={() => saveModelSettings(modelSettings)}
                className="px-4 py-2 bg-zinc-900 text-white text-xs font-medium rounded hover:bg-zinc-800 transition-colors shadow-sm"
              >
                保存所有引擎
              </button>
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
              <button type="button" onClick={() => setXhsAccountExpanded((value) => !value)} className="flex w-full flex-col gap-3 text-left lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <span className={`block text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Xiaohongshu PC Account' : '小红书 PC 账号'}</span>
                  <span className="block text-xs text-zinc-500 mt-0.5">
                    {isEnglish
                      ? `${xhsAccounts.length} account(s) · ${xhsAccountExpanded ? 'Expanded' : 'Collapsed'}`
                      : `${xhsAccounts.length} 个账号 · ${xhsAccountExpanded ? '已展开' : '已收起'}`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Icon name={xhsAccountExpanded ? 'chevronDown' : 'chevronRight'} className="h-4 w-4 text-zinc-400" />
                </div>
              </button>
              {xhsAccountExpanded && (
                <>
                <div className="flex flex-wrap gap-2">
                  <button onClick={refreshXhsAccounts} disabled={xhsBusy} className={`inline-flex items-center gap-2 px-4 py-1.5 rounded text-xs font-medium transition-colors disabled:opacity-50 ${isDark ? 'bg-white/10 text-zinc-200 hover:bg-white/15' : 'bg-zinc-900 text-white hover:bg-zinc-800'}`}><Icon name="refresh" className="w-3.5 h-3.5" />{isEnglish ? 'Refresh' : '刷新'}</button>
                </div>
              <div className="grid gap-3 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setXhsBindMethod((current) => current === 'phone' ? null : 'phone')}
                  disabled={xhsBusy}
                  className={`group flex min-h-24 items-center gap-4 rounded-xl border p-4 text-left transition-all disabled:opacity-50 ${xhsBindMethod === 'phone' ? (isDark ? 'border-emerald-300/40 bg-emerald-400/10' : 'border-emerald-200 bg-emerald-50') : (isDark ? 'border-white/10 bg-black/20 hover:border-white/25 hover:bg-white/10' : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 hover:bg-white hover:shadow-sm')}`}
                >
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${xhsBindMethod === 'phone' ? 'bg-emerald-500 text-white' : (isDark ? 'bg-white/10 text-zinc-100' : 'bg-zinc-900 text-white')}`}>
                    <Icon name="message" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Phone verification' : '手机验证码'}</span>
                    <span className={`mt-1 block text-xs leading-5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Preferred. Log in with SMS code.' : '优先方式，手机号接收验证码登录。'}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={startXhsQrLogin}
                  disabled={xhsBusy}
                  className={`group flex min-h-24 items-center gap-4 rounded-xl border p-4 text-left transition-all disabled:opacity-50 ${isDark ? 'border-white/10 bg-black/20 hover:border-white/25 hover:bg-white/10' : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 hover:bg-white hover:shadow-sm'}`}
                >
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${isDark ? 'bg-white/10 text-zinc-100' : 'bg-zinc-900 text-white'}`}>
                    <Icon name="layout" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Bind with QR code' : '扫码绑定'}</span>
                    <span className={`mt-1 block text-xs leading-5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Recommended. Scan in the Xiaohongshu app.' : '推荐方式，使用小红书手机端扫码授权。'}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setXhsBindMethod((current) => current === 'cookie' ? null : 'cookie')}
                  className={`group flex min-h-24 items-center gap-4 rounded-xl border p-4 text-left transition-all ${xhsBindMethod === 'cookie' ? (isDark ? 'border-rose-300/40 bg-rose-400/10' : 'border-rose-200 bg-rose-50') : (isDark ? 'border-white/10 bg-black/20 hover:border-white/25 hover:bg-white/10' : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 hover:bg-white hover:shadow-sm')}`}
                >
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${xhsBindMethod === 'cookie' ? 'bg-rose-500 text-white' : (isDark ? 'bg-white/10 text-zinc-100' : 'bg-white text-zinc-700 border border-zinc-200')}`}>
                    <Icon name="file" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Import Cookie manually' : '手动导入 Cookie'}</span>
                    <span className={`mt-1 block text-xs leading-5 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Use this only when you already have a PC cookie.' : '已有 PC Cookie 时使用，适合高级用户。'}</span>
                  </span>
                </button>
              </div>
              {xhsBindMethod === 'phone' && (
                <div className={`grid gap-3 rounded-xl border p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] animate-in fade-in slide-in-from-top-1 ${isDark ? 'border-white/10 bg-black/20' : 'border-emerald-100 bg-emerald-50/50'}`}>
                  <input
                    value={xhsPhone}
                    onChange={(event) => setXhsPhone(event.target.value)}
                    placeholder={isEnglish ? 'Phone number' : '请输入手机号'}
                    className={`h-11 rounded-lg border px-3 text-sm focus:outline-none ${isDark ? 'bg-zinc-950/70 border-white/10 text-zinc-100 placeholder:text-zinc-500 focus:border-white/30' : 'bg-white border-emerald-100 text-zinc-900 focus:border-emerald-300'}`}
                  />
                  <input
                    value={xhsPhoneCode}
                    onChange={(event) => setXhsPhoneCode(event.target.value)}
                    placeholder={isEnglish ? 'Verification code' : '请输入验证码'}
                    className={`h-11 rounded-lg border px-3 text-sm focus:outline-none ${isDark ? 'bg-zinc-950/70 border-white/10 text-zinc-100 placeholder:text-zinc-500 focus:border-white/30' : 'bg-white border-emerald-100 text-zinc-900 focus:border-emerald-300'}`}
                  />
                  <div className="flex gap-2">
                    <button onClick={sendXhsPhoneCode} disabled={xhsBusy || !xhsPhone.trim()} className={`rounded-lg px-4 py-2 text-xs font-medium text-white transition-colors disabled:opacity-50 ${isDark ? 'bg-emerald-500 hover:bg-emerald-400' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
                      {isEnglish ? 'Send code' : '发送验证码'}
                    </button>
                    <button onClick={confirmXhsPhoneLogin} disabled={xhsBusy || !xhsPhone.trim() || !xhsPhoneCode.trim()} className={`rounded-lg px-4 py-2 text-xs font-medium text-white transition-colors disabled:opacity-50 ${isDark ? 'bg-zinc-700 hover:bg-zinc-600' : 'bg-zinc-900 hover:bg-zinc-800'}`}>
                      {isEnglish ? 'Bind' : '确认绑定'}
                    </button>
                  </div>
                </div>
              )}
              {xhsBindMethod === 'cookie' && (
                <div className={`grid gap-3 rounded-xl border p-3 lg:grid-cols-[minmax(0,1fr)_auto] animate-in fade-in slide-in-from-top-1 ${isDark ? 'border-white/10 bg-black/20' : 'border-rose-100 bg-rose-50/50'}`}>
                  <textarea
                    value={xhsCookie}
                    onChange={(event) => setXhsCookie(event.target.value)}
                    placeholder={isEnglish ? 'Paste Xiaohongshu PC cookie string' : '粘贴小红书 PC Cookie 字符串'}
                    className={`min-h-24 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none ${isDark ? 'bg-zinc-950/70 border-white/10 text-zinc-100 placeholder:text-zinc-500 focus:border-white/30' : 'bg-white border-rose-100 text-zinc-900 focus:border-rose-300'}`}
                  />
                  <div className="flex gap-2 lg:flex-col lg:justify-between">
                    <button
                      onClick={importXhsCookie}
                      disabled={xhsBusy || !xhsCookie.trim()}
                      className={`flex-1 rounded-lg px-4 py-2 text-xs font-medium text-white transition-colors disabled:opacity-50 ${isDark ? 'bg-rose-500 hover:bg-rose-400' : 'bg-rose-500 hover:bg-rose-600'}`}
                    >
                      {isEnglish ? 'Import' : '导入'}
                    </button>
                    <button
                      onClick={() => {
                        setXhsBindMethod(null);
                        setXhsCookie('');
                      }}
                      disabled={xhsBusy}
                      className={`flex-1 rounded-lg border px-4 py-2 text-xs font-medium disabled:opacity-50 ${isDark ? 'border-white/10 text-zinc-300 hover:bg-white/10' : 'border-zinc-200 text-zinc-600 hover:bg-white'}`}
                    >
                      {isEnglish ? 'Cancel' : '取消'}
                    </button>
                  </div>
                </div>
              )}
              <div className="space-y-2">
                {xhsAccounts.map(account => (
                  <div key={account.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-zinc-50'}`}>
                    <div>
                      <span className={`block text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{account.nickname || `Account ${account.id}`}</span>
                      <span className="block text-xs text-zinc-500">{account.sub_type} · {account.status}{account.status_message ? ` · ${account.status_message}` : ''}</span>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => checkXhsAccount(account.id)} disabled={xhsBusy} className={`px-3 py-1.5 rounded border text-xs font-medium disabled:opacity-50 ${isDark ? 'border-white/10 text-zinc-300 hover:bg-white/10' : 'border-zinc-200 text-zinc-600 hover:bg-white'}`}>{isEnglish ? 'Check' : '检查'}</button>
                      <button onClick={() => setDeleteAccountTarget(account)} disabled={xhsBusy} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium disabled:opacity-50 ${isDark ? 'border-red-400/20 text-red-300 hover:bg-red-400/10' : 'border-red-100 text-red-600 hover:bg-red-50'}`}><Icon name="trash" className="w-3.5 h-3.5" />{isEnglish ? 'Remove' : '移除'}</button>
                    </div>
                  </div>
                ))}
                {!xhsAccounts.length && <div className="text-sm text-zinc-500">{isEnglish ? 'No Xiaohongshu account imported.' : '尚未导入小红书账号。'}</div>}
              </div>
              </>
              )}
            </div>
            <div className="p-5 space-y-4">
              <button type="button" onClick={() => setXhsSafetyExpanded((value) => !value)} className="flex w-full flex-col gap-3 text-left lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <span className={`block text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Xiaohongshu safe collection mode' : '小红书安全采集模式'}</span>
                  <span className="block text-xs text-zinc-500 mt-0.5">
                    {xhsSafetySettings.enabled ? (isEnglish ? 'ON' : '已开启') : (isEnglish ? 'OFF' : '已关闭')}
                    {' · '}
                    {isEnglish
                      ? `${xhsSafetySettings.dailyLimit}/day · ${xhsSafetySettings.minIntervalMinutes}-${xhsSafetySettings.maxIntervalMinutes} min · ${xhsSafetySettings.singleRunLimit}/run`
                      : `每日 ${xhsSafetySettings.dailyLimit} · ${xhsSafetySettings.minIntervalMinutes}-${xhsSafetySettings.maxIntervalMinutes} 分钟/次 · 单次 ${xhsSafetySettings.singleRunLimit}`}
                    {xhsSafetySettings.autoRouteAccounts ? (isEnglish ? ' · auto routing' : ' · 自动切号') : ''}
                  </span>
                </div>
                <Icon name={xhsSafetyExpanded ? 'chevronDown' : 'chevronRight'} className="h-4 w-4 text-zinc-400" />
              </button>
              {xhsSafetyExpanded && (
                <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  onClick={() => updateXhsSafetySettings({ enabled: !xhsSafetySettings.enabled })}
                  className={`inline-flex h-8 w-[86px] items-center rounded-full border px-1 transition-all ${xhsSafetySettings.enabled ? isDark ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200' : 'border-emerald-200 bg-emerald-50 text-emerald-700' : isDark ? 'border-white/10 bg-white/5 text-zinc-500' : 'border-zinc-200 bg-zinc-100 text-zinc-500'}`}
                >
                  <span className="px-2 text-[10px] font-bold uppercase tracking-wider">{xhsSafetySettings.enabled ? 'ON' : 'OFF'}</span>
                  <span className={`ml-auto block h-6 w-6 rounded-full shadow-sm ${xhsSafetySettings.enabled ? 'bg-emerald-500' : isDark ? 'bg-zinc-600' : 'bg-white'}`}></span>
                </button>
                <button onClick={resetXhsSafetySettings} className={`rounded-lg border px-3 py-2 text-xs font-medium ${isDark ? 'border-white/10 text-zinc-300 hover:bg-white/10' : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'}`}>
                  {isEnglish ? 'Restore defaults' : '恢复默认'}
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-4">
                <label className="space-y-1.5">
                  <span className="block text-xs font-medium text-zinc-500">{isEnglish ? 'Daily limit/account' : '单账号每日上限'}</span>
                  <input value={xhsSafetySettings.dailyLimit} onChange={(event) => updateXhsSafetySettings({ dailyLimit: Math.max(1, Number(event.target.value) || 200) })} className={`w-full rounded-lg border px-3 py-2 text-sm ${isDark ? 'border-white/10 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'}`} />
                </label>
                <label className="space-y-1.5">
                  <span className="block text-xs font-medium text-zinc-500">{isEnglish ? 'Min interval/min' : '最小间隔/分钟'}</span>
                  <input value={xhsSafetySettings.minIntervalMinutes} onChange={(event) => updateXhsSafetySettings({ minIntervalMinutes: Math.max(1, Number(event.target.value) || 3) })} className={`w-full rounded-lg border px-3 py-2 text-sm ${isDark ? 'border-white/10 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'}`} />
                </label>
                <label className="space-y-1.5">
                  <span className="block text-xs font-medium text-zinc-500">{isEnglish ? 'Max interval/min' : '建议间隔/分钟'}</span>
                  <input value={xhsSafetySettings.maxIntervalMinutes} onChange={(event) => updateXhsSafetySettings({ maxIntervalMinutes: Math.max(1, Number(event.target.value) || 5) })} className={`w-full rounded-lg border px-3 py-2 text-sm ${isDark ? 'border-white/10 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'}`} />
                </label>
                <label className="space-y-1.5">
                  <span className="block text-xs font-medium text-zinc-500">{isEnglish ? 'Single run cap' : '单次采集上限'}</span>
                  <input value={xhsSafetySettings.singleRunLimit} onChange={(event) => updateXhsSafetySettings({ singleRunLimit: Math.max(1, Number(event.target.value) || 20) })} className={`w-full rounded-lg border px-3 py-2 text-sm ${isDark ? 'border-white/10 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'}`} />
                </label>
              </div>
              <label className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-3 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-zinc-50'}`}>
                <span>
                  <span className={`block text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Multi-account auto routing' : '多账号自动路由'}</span>
                  <span className="mt-0.5 block text-xs text-zinc-500">{isEnglish ? 'Switch to another available account when the current one is limited, expired, cooling down, or over quota.' : '当前账号风控、失效、冷却中或额度用尽时，自动切换到其他可用账号。'}</span>
                </span>
                <input
                  type="checkbox"
                  checked={xhsSafetySettings.autoRouteAccounts}
                  onChange={(event) => updateXhsSafetySettings({ autoRouteAccounts: event.target.checked })}
                  className="h-4 w-4 accent-emerald-600"
                />
              </label>
              <div className={`rounded-lg border px-3 py-3 text-xs leading-6 ${isDark ? 'border-amber-400/20 bg-amber-400/10 text-amber-100' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
                {isEnglish
                  ? 'Recommendation: no more than 200 notes per account per day, collect every 3-5 minutes, and avoid continuous long-running collection. If “too frequent” appears, the platform has rate-limited the account and usually recovers the next day.'
                  : '建议：单账号每日不超过 200 篇，采集间隔控制在 3～5 分钟/次，避免长时间连续采集。出现“访问频繁”说明已触发平台风控，插件无法解除，通常次日恢复。'}
              </div>
              </>
              )}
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

        {xhsQrSession && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 py-6">
            <div className={`w-full max-w-sm rounded-lg border p-5 shadow-xl ${isDark ? 'border-white/10 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold">{isEnglish ? 'Xiaohongshu QR Login' : '小红书扫码登录'}</h3>
                  <p className="mt-1 text-sm text-zinc-500">{isEnglish ? 'Open Xiaohongshu and scan this code.' : '打开小红书手机端，扫描二维码完成授权。'}</p>
                </div>
                <button className={`rounded-md border px-3 py-2 text-sm font-medium ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`} onClick={() => setXhsQrSession(null)}>{isEnglish ? 'Close' : '关闭'}</button>
              </div>
              <div className="mt-5 flex justify-center">
                <div className="h-[288px] w-[288px] rounded-md border border-zinc-200 bg-white p-3">
                  {xhsQrImage ? <img src={xhsQrImage} alt={isEnglish ? 'Xiaohongshu QR login code' : '小红书扫码登录二维码'} className="h-full w-full" /> : <div className="flex h-full items-center justify-center text-sm text-zinc-500">{isEnglish ? 'Generating...' : '二维码生成中...'}</div>}
                </div>
              </div>
              <div className={`mt-4 rounded-md border px-3 py-2 text-sm ${isDark ? 'border-white/10 bg-white/5 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-600'}`}>
                {xhsQrMessage || (isEnglish ? 'Waiting for scan...' : '等待扫码...')}
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button className={`rounded-md border px-3 py-2 text-sm font-medium ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`} onClick={startXhsQrLogin} disabled={xhsBusy}>{isEnglish ? 'Refresh QR' : '刷新二维码'}</button>
              </div>
            </div>
          </div>
        )}

        {deleteAccountTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 py-6">
            <div className={`w-full max-w-md rounded-xl border p-5 shadow-2xl animate-in fade-in zoom-in-95 ${isDark ? 'border-white/10 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'}`}>
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${isDark ? 'bg-red-400/10 text-red-300' : 'bg-red-50 text-red-600'}`}>
                  <Icon name="trash" className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold">{isEnglish ? 'Remove Xiaohongshu account?' : '移除小红书账号？'}</h3>
                  <p className={`mt-1 text-sm leading-6 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
                    {isEnglish ? 'This only removes the local account cookie and authorization record. Collected notes remain in the library.' : '只会删除本地账号 Cookie 和授权记录，已采集的素材仍保留在素材库。'}
                  </p>
                  <div className={`mt-3 rounded-lg border px-3 py-2 text-sm ${isDark ? 'border-white/10 bg-white/5 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-600'}`}>
                    {deleteAccountTarget.nickname || `Account ${deleteAccountTarget.id}`}
                    <span className="ml-2 text-xs opacity-70">{deleteAccountTarget.sub_type} · {deleteAccountTarget.status}</span>
                  </div>
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  onClick={() => setDeleteAccountTarget(null)}
                  disabled={xhsBusy}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-50 ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`}
                >
                  {isEnglish ? 'Cancel' : '取消'}
                </button>
                <button
                  onClick={() => deleteXhsAccount(deleteAccountTarget.id)}
                  disabled={xhsBusy}
                  className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${isDark ? 'bg-red-500 hover:bg-red-400' : 'bg-red-600 hover:bg-red-700'}`}
                >
                  {xhsBusy ? (isEnglish ? 'Removing...' : '移除中...') : (isEnglish ? 'Remove' : '确认移除')}
                </button>
              </div>
            </div>
          </div>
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

async function testModelConnectionInBrowser(config) {
  const provider = String(config?.provider || '');
  const baseUrl = String(config?.baseUrl || '').replace(/\/+$/, '');
  const apiKey = String(config?.apiKey || '').trim();
  const model = String(config?.model || '').trim();
  if (!provider) throw new Error('缺少服务协议类型。');
  if (!baseUrl) throw new Error('缺少 Base URL。');
  if (!apiKey) throw new Error('缺少 API Key。');
  if (!model) throw new Error('缺少 Model ID。');

  const startedAt = Date.now();
  if (provider === 'custom_anthropic') {
    const response = await fetch(baseUrl.endsWith('/v1') ? `${baseUrl}/messages` : `${baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model,
        max_tokens: 8,
        messages: [{ role: 'user', content: 'ping' }]
      })
    });
    const payload = await safeParseJson(response);
    if (!response.ok) throw new Error(payload?.error?.message || payload?.detail || 'Anthropic 连接失败。');
    return { ok: true, model, latency_ms: Date.now() - startedAt, message: 'Anthropic 连接成功。' };
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 8,
      messages: [{ role: 'user', content: 'ping' }]
    })
  });
  const payload = await safeParseJson(response);
  if (!response.ok) throw new Error(payload?.error?.message || payload?.detail || '模型连接失败。');
  return { ok: true, model, latency_ms: Date.now() - startedAt, message: '模型连接成功。' };
}

async function safeParseJson(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}
