// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { INTELLIGENCE_OPTIONS, PERMISSION_OPTIONS, SOCIAL_SOURCE_OPTIONS } from '../../lib/constants';
import { getActiveModelConfig, loadModelSettings } from '../../lib/modelSettings';

export const AgentComposer = ({ isDark, isEnglish, tierLabel, onOpenSettings, onSend }) => {
  const [input, setInput] = useState('');
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showSourceMenu, setShowSourceMenu] = useState(false);
  const [showPermissionMenu, setShowPermissionMenu] = useState(false);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [planModeEnabled, setPlanModeEnabled] = useState(false);
  const [selectedSources, setSelectedSources] = useState(['xiaohongshu', 'douyin']);
  const [customUrls, setCustomUrls] = useState([]);
  const [currentUrl, setCurrentUrl] = useState('');
  const [modelSettings, setModelSettings] = useState(() => loadModelSettings());
  const [selectedModel, setSelectedModel] = useState(() => getActiveModelConfig(loadModelSettings())?.id || '1');
  const [selectedIntelligence, setSelectedIntelligence] = useState('高');
  const [permission, setPermission] = useState('default');
  const [attachments, setAttachments] = useState([]);
  const fileInputRef = useRef(null);
  const sources = SOCIAL_SOURCE_OPTIONS;
  const modelOptions = modelSettings.configs.map((config) => ({
    value: config.id,
    label: config.name,
    intelligence: inferModelIntelligence(config.model),
    provider: config.provider,
    model: config.model,
    userConfigured: true
  }));
  const activeModel = modelOptions.find(model => model.value === selectedModel) || modelOptions.find(model => model.value === modelSettings.activeId) || modelOptions[0];
  const activePermission = PERMISSION_OPTIONS.find(item => item.value === permission) || PERMISSION_OPTIONS[0];
  const sourceLabel = (source) => {
    const option = sources.find(item => item.value === source);
    return option ? (isEnglish ? option.en : option.zh) : source;
  };
  const modelLabel = (model) => {
    if (!model) return '';
    if (!isEnglish) return model.label;
    const intelligence = { '低': 'Low', '中': 'Medium', '高': 'High', '超高': 'Ultra' }[model.intelligence] || model.intelligence;
    return model.label || `${model.model} (${intelligence})`;
  };
  const intelligenceLabel = (model) => {
    const value = typeof model === 'string' ? model : model?.intelligence;
    if (!value) return '';
    const option = INTELLIGENCE_OPTIONS.find(item => item.value === value);
    if (!option) return value;
    return isEnglish ? option.en : option.zh;
  };
  const intelligenceTitle = isEnglish ? 'Intelligence' : '智能等级';
  const userConfiguredModels = modelOptions.filter(model => model.userConfigured);

  useEffect(() => {
    const onModelSettingsChanged = (event) => {
      const next = event.detail || loadModelSettings();
      setModelSettings(next);
      setSelectedModel((current) => next.configs.some((config) => config.id === current) ? current : (next.activeId || next.configs[0]?.id || current));
    };
    window.addEventListener('autopic:modelSettingsChanged', onModelSettingsChanged);
    return () => window.removeEventListener('autopic:modelSettingsChanged', onModelSettingsChanged);
  }, []);

  useEffect(() => {
    if (!modelOptions.length) return;
    if (!modelOptions.some((model) => model.value === selectedModel)) {
      setSelectedModel(modelSettings.activeId || modelOptions[0].value);
    }
  }, [modelOptions, selectedModel, modelSettings.activeId]);

  const closeAllMenus = () => {
    setShowAttachMenu(false);
    setShowSourceMenu(false);
    setShowPermissionMenu(false);
    setShowModelMenu(false);
  };

  useEffect(() => {
    const hasOpenMenu = showAttachMenu || showSourceMenu || showPermissionMenu || showModelMenu;
    if (!hasOpenMenu) return;

    const handlePointerDown = (event) => {
      const target = event.target;
      if (target?.closest?.('[data-floating-menu], [data-menu-trigger]')) return;
      closeAllMenus();
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') closeAllMenus();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showAttachMenu, showSourceMenu, showPermissionMenu, showModelMenu]);

  const toggleSource = (source) => {
    setSelectedSources(prev => prev.includes(source) ? prev.filter(s => s !== source) : [...prev, source]);
  };

  const addCustomUrl = () => {
    if (currentUrl && !customUrls.includes(currentUrl)) {
      setCustomUrls([...customUrls, currentUrl]);
      setCurrentUrl('');
    }
  };

  const removeCustomUrl = (url) => {
    setCustomUrls(customUrls.filter(u => u !== url));
  };

  const handlePickFiles = (accept = '*/*') => {
    if (!fileInputRef.current) return;
    fileInputRef.current.accept = accept;
    fileInputRef.current.click();
  };

  const handleFilesSelected = (event) => {
    const files = Array.from(event.target.files || []);
    const next = files.map((file) => ({
      id: `${file.name}_${file.lastModified}_${Date.now()}`,
      name: file.name,
      type: file.type || 'application/octet-stream',
      size: file.size,
      isImage: file.type?.startsWith('image/'),
      preview: file.type?.startsWith('image/') ? URL.createObjectURL(file) : null,
    }));
    setAttachments(prev => [...prev, ...next]);
    setShowAttachMenu(false);
    event.target.value = '';
  };

  const removeAttachment = (id) => {
    setAttachments(prev => prev.filter(file => {
      if (file.id === id && file.preview) URL.revokeObjectURL(file.preview);
      return file.id !== id;
    }));
  };

  const handleSend = () => {
    if (!input.trim() && attachments.length === 0) return;
    const displaySources = selectedSources.map(sourceLabel);
    if (selectedSources.includes('url') && customUrls.length > 0) {
      const urlIndex = selectedSources.indexOf('url');
      displaySources[urlIndex] = `${sourceLabel('url')} (${customUrls.length})`;
    }
    onSend({
      text: input || (isEnglish ? 'Uploaded attachments. Please continue from these files.' : '已上传附件，请基于附件继续分析。'),
      sources: displaySources,
      selectedSources,
      attachments,
      modelLabel: modelLabel(activeModel),
      intelligence: selectedIntelligence,
    });
    setInput('');
    setAttachments([]);
    setShowSourceMenu(false);
    setShowAttachMenu(false);
  };

  return (
      <div className={`pb-3 pt-3 shrink-0 px-4 sm:px-8 border-t backdrop-blur-xl transition-colors ${isDark ? 'bg-[#09090b]/78 border-white/10' : 'bg-zinc-50/70 border-white/60'}`}>
        <div className="max-w-5xl mx-auto relative">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFilesSelected}
          />
          
          {/* 附件菜单 */}
          {showAttachMenu && (
            <div data-floating-menu className={`absolute left-4 bottom-[92px] p-3 border rounded-2xl w-64 z-50 shadow-2xl animate-in fade-in slide-in-from-bottom-2 ${isDark ? 'bg-zinc-950 border-white/10 text-zinc-100 shadow-black/40' : 'bg-white border-zinc-200'}`}>
              <button
                onClick={() => handlePickFiles('*/*')}
                className={`w-full flex items-center gap-3 px-2.5 py-3 rounded-xl text-sm text-left transition-colors ${isDark ? 'hover:bg-white/10 text-zinc-200' : 'hover:bg-zinc-50 text-zinc-700'}`}
              >
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${isDark ? 'bg-white/10 text-zinc-100' : 'bg-zinc-100 text-zinc-900'}`}><Icon name="paperclip" className="w-4 h-4" /></span>
                {isEnglish ? 'Add photos and files' : '添加照片和文件'}
              </button>
              <div className={`mx-2 my-1 h-px ${isDark ? 'bg-white/10' : 'bg-zinc-100'}`} />
              <div className="flex items-center justify-between px-2.5 py-2.5">
                <div className="flex items-center gap-3">
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${isDark ? 'bg-white/10 text-zinc-100' : 'bg-zinc-100 text-zinc-900'}`}><Icon name="sparkles" className="w-4 h-4" /></span>
                  <span className={`${isDark ? 'text-zinc-200' : 'text-zinc-700'} text-sm`}>{isEnglish ? 'Plan mode' : '计划模式'}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={planModeEnabled}
                  onClick={() => setPlanModeEnabled(prev => !prev)}
                  className={`relative inline-flex h-6 w-10 items-center rounded-full transition-colors ${planModeEnabled ? 'bg-zinc-900' : isDark ? 'bg-white/20' : 'bg-zinc-200'}`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${planModeEnabled ? 'translate-x-5' : 'translate-x-1'}`}
                  />
                </button>
              </div>
              <div className={`mx-2 my-1 h-px ${isDark ? 'bg-white/10' : 'bg-zinc-100'}`} />
              <button
                onClick={() => { setShowSourceMenu(true); setShowAttachMenu(false); }}
                className={`w-full flex items-center justify-between px-2.5 py-3 rounded-xl text-sm text-left transition-colors ${isDark ? 'hover:bg-white/10 text-zinc-200' : 'hover:bg-zinc-50 text-zinc-700'}`}
              >
                <span className="flex items-center gap-3">
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${isDark ? 'bg-white/10 text-zinc-100' : 'bg-zinc-100 text-zinc-900'}`}><Icon name="layout" className="w-4 h-4" /></span>
                  {isEnglish ? 'Plugins' : '插件'}
                </span>
                <Icon name="chevronRight" className={`w-4 h-4 ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`} />
              </button>
            </div>
          )}
          
          {/* 数据源选择浮层 */}
          {showSourceMenu && (
            <div data-floating-menu className={`absolute left-4 bottom-[92px] p-4 border rounded-2xl w-80 z-50 shadow-2xl animate-in fade-in slide-in-from-bottom-2 ${isDark ? 'bg-zinc-950 border-white/10 text-zinc-100 shadow-black/40' : 'bg-white border-zinc-200'}`}>
              <div className="flex justify-between items-center mb-4">
                <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Pinned data sources' : '定投采集数据源'}</span>
                <button onClick={() => setShowSourceMenu(false)} className={`${isDark ? 'text-zinc-500 hover:text-white' : 'text-zinc-400 hover:text-zinc-900'} transition-colors`}><Icon name="close" className="w-4 h-4" /></button>
              </div>
              <div className="flex flex-wrap gap-2">
                {sources.map(src => (
                  <button
                    key={src.value}
                    onClick={() => toggleSource(src.value)}
                    className={`text-xs px-3 py-1.5 border rounded-full transition-colors ${selectedSources.includes(src.value) ? isDark ? 'border-white bg-white text-zinc-950' : 'border-zinc-900 bg-zinc-900 text-white' : isDark ? 'border-white/10 text-zinc-400 hover:border-white/30' : 'border-zinc-200 text-zinc-600 hover:border-zinc-400'}`}
                  >
                    {isEnglish ? src.en : src.zh}
                  </button>
                ))}
              </div>
              
              {/* 自定义网站多开面板 */}
              {selectedSources.includes('url') && (
                <div className={`mt-4 pt-3 border-t animate-in fade-in slide-in-from-top-1 ${isDark ? 'border-white/10' : 'border-zinc-100'}`}>
                  <label className="block text-[10px] font-medium text-zinc-500 mb-1.5 uppercase tracking-wider">{isEnglish ? 'Custom URL source panel' : '自定义网站数据源面板'}</label>
                  <div className="flex gap-2 mb-3">
                    <input
                      type="text"
                      value={currentUrl}
                      onChange={(e) => setCurrentUrl(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addCustomUrl()}
                      placeholder="https://example.com/..."
                      className={`flex-1 text-xs border rounded-md px-3 py-2 focus:outline-none transition-colors ${isDark ? 'bg-white/5 border-white/10 text-zinc-100 placeholder:text-zinc-600 focus:border-white/30' : 'bg-zinc-50 border-zinc-200 focus:border-zinc-900 focus:bg-white'}`}
                    />
                    <button onClick={addCustomUrl} className={`${isDark ? 'bg-white text-zinc-950 hover:bg-zinc-200' : 'bg-zinc-900 text-white hover:bg-zinc-800'} px-3 py-2 rounded-md text-xs font-medium transition-colors`}>
                      {isEnglish ? 'Add' : '添加'}
                    </button>
                  </div>
                  
                  {customUrls.length > 0 && (
                    <div className="max-h-24 overflow-y-auto space-y-1.5 pr-1">
                      {customUrls.map((url, idx) => (
                        <div key={idx} className={`flex justify-between items-center border px-2.5 py-1.5 rounded-md group ${isDark ? 'bg-white/5 border-white/10' : 'bg-zinc-50 border-zinc-100'}`}>
                          <span className={`text-[11px] truncate max-w-[200px] ${isDark ? 'text-zinc-300' : 'text-zinc-600'}`} title={url}>{url}</span>
                          <button onClick={() => removeCustomUrl(url)} className="text-zinc-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all">
                            <Icon name="close" className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <p className="text-[10px] text-zinc-400 mt-4 border-t border-zinc-100 pt-3">
                {isEnglish ? '* Selected sources become Aiden’s analysis pool for ideas and audience sentiment.' : '* 选中源将作为 Aiden 提取灵感和受众情绪的分析基准池。'}
              </p>
            </div>
          )}

          {showModelMenu && (
            <div data-floating-menu className={`absolute right-4 sm:right-56 bottom-[92px] z-50 animate-in fade-in slide-in-from-bottom-2`}>
              <div className={`w-64 max-h-[340px] overflow-y-auto rounded-2xl border p-2 shadow-2xl ${isDark ? 'bg-zinc-950 border-white/10 shadow-black/40 text-zinc-100' : 'bg-white border-zinc-200 text-zinc-900'}`}>
                <div className="px-3 pt-2 pb-2 text-xs text-zinc-400">{isEnglish ? 'User configured models' : '用户配置模型'}</div>
                <div className={`rounded-xl p-1 ${isDark ? 'bg-black/30' : 'bg-zinc-50'}`}>
                  {userConfiguredModels.map(model => (
                    <button
                      key={model.value}
                      onClick={() => {
                        setSelectedModel(model.value);
                        setSelectedIntelligence(model.intelligence || selectedIntelligence);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm ${activeModel.value === model.value ? isDark ? 'bg-white/10 text-white' : 'bg-white text-zinc-900 shadow-sm' : isDark ? 'text-zinc-400 hover:bg-white/10 hover:text-zinc-100' : 'text-zinc-600 hover:bg-white hover:text-zinc-900'}`}
                    >
                            <span className="min-w-0 flex items-center gap-2">
                              <span className="truncate">{model.label}</span>
                              <span className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded ${isDark ? 'bg-white/10 text-zinc-400' : 'bg-zinc-100 text-zinc-500'}`}>{intelligenceLabel(model)}</span>
                            </span>
                            {activeModel.value === model.value && <Icon name="check" className="w-4 h-4" />}
                          </button>
                  ))}
                </div>
                <div className={`mt-3 border-t pt-3 ${isDark ? 'border-white/10' : 'border-zinc-100'}`}>
                  <div className="px-3 pb-2 text-xs text-zinc-400">{intelligenceTitle}</div>
                  <div className="grid grid-cols-4 gap-1">
                    {INTELLIGENCE_OPTIONS.map(option => (
                      <button
                        key={option.value}
                        onClick={() => setSelectedIntelligence(option.value)}
                        className={`rounded-lg px-2 py-2 text-xs font-medium transition-colors ${selectedIntelligence === option.value ? isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white' : isDark ? 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-100' : 'bg-zinc-50 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'}`}
                      >
                        {isEnglish ? option.en : option.zh}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className={`relative rounded-3xl border p-3 transition-all duration-300 shadow-sm backdrop-blur-2xl ${
            isDark ? 'bg-zinc-950/80 border-white/10 shadow-black/30 focus-within:border-[var(--accent)]' : 'bg-white/70 border-white/70 focus-within:border-[var(--accent-border)]'
          }`}>
            <div className="relative">
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-3 pb-4">
                  {attachments.map(file => (
                    <div key={file.id} className={`relative flex items-center gap-2 border rounded-2xl p-2 pr-8 ${isDark ? 'bg-white/5 border-white/10' : 'bg-zinc-50 border-zinc-200'}`}>
                      {file.isImage && file.preview ? (
                        <img src={file.preview} alt={file.name} className="w-16 h-14 rounded-xl object-cover border border-white/60" />
                      ) : (
                        <span className="w-12 h-12 rounded-xl bg-white border border-zinc-200 flex items-center justify-center text-[var(--accent)]"><Icon name="file" className="w-5 h-5" /></span>
                      )}
                      <span className={`text-xs max-w-[150px] truncate ${isDark ? 'text-zinc-300' : 'text-zinc-600'}`}>{file.name}</span>
                      <button onClick={() => removeAttachment(file.id)} className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-zinc-900 text-white flex items-center justify-center">
                        <Icon name="close" className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-start gap-3 min-h-[78px]">
                <div className={`mt-1 w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 border ${isDark ? 'bg-white/5 border-white/10 text-[var(--accent)]' : 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]'}`}>
                  <Icon name="sparkles" className="w-4 h-4" />
                </div>
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={isEnglish ? 'Ask Aiden to research, plan, create, or continue with the uploaded files...' : '要求后续变更，或让 Aiden 采集、分析、生成内容...'}
                  rows={2}
                  className={`flex-1 min-h-[74px] resize-none bg-transparent pt-2 pr-3 text-[15px] leading-6 focus:outline-none ${
                    isDark ? 'text-zinc-100 placeholder:text-zinc-600' : 'text-zinc-900 placeholder:text-zinc-400'
                  }`}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <button 
                    data-menu-trigger
                    onClick={() => { setShowAttachMenu(!showAttachMenu); setShowSourceMenu(false); setShowPermissionMenu(false); setShowModelMenu(false); }}
                    className={`p-2 rounded-full transition-colors ${showAttachMenu ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : isDark ? 'text-zinc-400 hover:text-white hover:bg-white/10' : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'}`}
                    title={isEnglish ? 'Upload image or file' : '上传图片或文件'}
                  >
                    <Icon name="plus" className="w-5 h-5" />
                  </button>
                  <div className="relative">
                    <button
                      data-menu-trigger
                      onClick={() => { setShowPermissionMenu(!showPermissionMenu); setShowAttachMenu(false); setShowSourceMenu(false); setShowModelMenu(false); }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${permission === 'full' ? isDark ? 'text-orange-300 hover:bg-orange-400/10' : 'text-orange-600 hover:bg-orange-50' : isDark ? 'text-zinc-400 hover:bg-white/10' : 'text-zinc-500 hover:bg-zinc-50'}`}
                    >
                      <Icon name="alert" className="w-4 h-4" /> {isEnglish ? activePermission.en : activePermission.zh}
                    </button>
                    {showPermissionMenu && (
                      <div data-floating-menu className={`absolute left-0 bottom-full mb-2 w-44 rounded-xl border p-1 shadow-xl z-50 ${isDark ? 'bg-zinc-950 border-white/10 shadow-black/40' : 'bg-white border-zinc-200'}`}>
                        {PERMISSION_OPTIONS.map(option => (
                          <button
                            key={option.value}
                            onClick={() => { setPermission(option.value); setShowPermissionMenu(false); }}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm ${permission === option.value ? isDark ? 'bg-white/10 text-zinc-100' : 'bg-zinc-100 text-zinc-900' : isDark ? 'text-zinc-400 hover:bg-white/10' : 'text-zinc-600 hover:bg-zinc-50'}`}
                          >
                            {isEnglish ? option.en : option.zh}
                            {permission === option.value && <Icon name="check" className="w-4 h-4" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3 min-w-0">
                  <button className={`px-3 py-1.5 rounded-xl text-sm font-medium ${isDark ? 'bg-white/10 text-zinc-200' : 'bg-white/70 text-zinc-600'}`}>{tierLabel}</button>
                  <span className={`w-3 h-3 rounded-full border-2 ${isDark ? 'border-zinc-500 border-t-[var(--accent)]' : 'border-zinc-300 border-t-[var(--accent)]'}`}></span>
                  <div className="relative w-44 max-w-[56vw]">
                    <button
                      data-menu-trigger
                      onClick={() => { setShowModelMenu(!showModelMenu); setShowAttachMenu(false); setShowSourceMenu(false); setShowPermissionMenu(false); }}
                      className={`w-full h-10 flex items-center justify-between border rounded-lg px-4 text-sm transition-colors ${isDark ? 'bg-white/5 border-white/15 text-zinc-100 hover:bg-white/10' : 'bg-white/70 border-white/80 text-zinc-800 hover:border-zinc-300'}`}
                    >
                      <span className="min-w-0 flex items-center gap-2">
                        <span className="truncate">{modelLabel(activeModel)}</span>
                        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] ${isDark ? 'bg-white/10 text-zinc-300' : 'bg-zinc-100 text-zinc-600'}`}>{intelligenceLabel(selectedIntelligence)}</span>
                      </span>
                      <Icon name="chevronDown" className={`w-4 h-4 text-zinc-400 transition-transform ${showModelMenu ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                  <button data-menu-trigger className={`text-sm flex items-center gap-1 ${isDark ? 'text-zinc-400 hover:text-zinc-100' : 'text-zinc-500 hover:text-zinc-900'}`} onClick={() => { setShowSourceMenu(!showSourceMenu); setShowAttachMenu(false); setShowModelMenu(false); setShowPermissionMenu(false); }}>
                    <Icon name="database" className="w-4 h-4" /> {isEnglish ? `${selectedSources.length} sources` : `${selectedSources.length} 源`}
                  </button>
                  <button onClick={handleSend} className={`p-3 rounded-full transition-colors ${isDark ? 'bg-white text-zinc-950 hover:bg-zinc-200' : 'bg-zinc-900 hover:bg-zinc-800 text-white'}`} title={isEnglish ? 'Send' : '发送'}>
                    <Icon name="send" className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="flex justify-between items-center mt-2 px-2">
            <p className={`text-xs tracking-wide ${isDark ? 'text-zinc-600' : 'text-zinc-400'}`}>{isEnglish ? 'Aiden collaboration network ready · MCP available' : 'Aiden 协作网络已就绪 · MCP 协议可用'}</p>
            <p className={`text-xs tracking-wide font-mono ${isDark ? 'text-zinc-600' : 'text-zinc-400'}`}>Agent Version: 2.0.4</p>
          </div>
        </div>
      </div>
  );
};

function inferModelIntelligence(modelId = '') {
  const text = String(modelId).toLowerCase();
  if (text.includes('flash') || text.includes('mini') || text.includes('nano')) return '高';
  if (text.includes('pro') || text.includes('sonnet') || text.includes('gpt-5')) return '超高';
  return '高';
}
