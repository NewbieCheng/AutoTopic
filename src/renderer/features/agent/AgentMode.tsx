// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { PipelineTracker } from '../../components/ui/PipelineTracker';
import { USER_TIER_OPTIONS, WORKFLOW_STEPS } from '../../lib/constants';
import { AgentComposer } from './AgentComposer';

export const AgentMode = ({ theme = 'light', language = 'zh-CN', userTier = 'pro', onOpenSettings = () => {} }) => {
  const isDark = theme === 'dark';
  const isEnglish = language.startsWith('en');
  const tierMeta = USER_TIER_OPTIONS.find(tier => tier.value === userTier) || USER_TIER_OPTIONS[1];
  const tierLabel = isEnglish ? tierMeta.en : tierMeta.zh;
  const workflowSteps = isEnglish
    ? ['Collect', 'Analyze', 'Business fit', 'Create', 'Publish', 'Monitor', 'Report']
    : WORKFLOW_STEPS;
  const greetingText = isEnglish ? 'Hi, I am Aiden. What should we create today?' : 'Hi，我是 Aiden。今天不加班，有什么创作任务交给我？';
  const createGreeting = () => [{ id: Date.now(), type: 'ai', isGreeting: true, text: greetingText }];
  const [messages, setMessages] = useState(() => createGreeting());
  const [activeConversationId, setActiveConversationId] = useState('today');
  const [historyCollapsed, setHistoryCollapsed] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState([
    { id: 'today', title: isEnglish ? 'Today’s creation brief' : '今天的创作任务', time: '刚刚', count: 1 },
    { id: 'weekly', title: isEnglish ? 'Weekly topic review' : '本周选题复盘', time: '昨天', count: 8 },
    { id: 'feishu', title: isEnglish ? 'Feishu sync planning' : '飞书同步方案', time: '周一', count: 5 },
  ]);
  const chatEndRef = useRef(null);

  const scrollToBottom = () => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => scrollToBottom(), [messages]);
  useEffect(() => {
    setMessages(prev => prev.map(msg => (
      msg.isGreeting
        ? { ...msg, text: isEnglish ? 'Hi, I am Aiden. What should we create today?' : 'Hi，我是 Aiden。今天不加班，有什么创作任务交给我？' }
        : msg
    )));
    setConversations(prev => prev.map(item => item.id === 'today' ? { ...item, title: isEnglish ? 'Today’s creation brief' : '今天的创作任务' } : item));
  }, [isEnglish]);

  const handleComposerSend = ({ text, sources, selectedSources, attachments, modelLabel }) => {
    setConversations(prev => prev.map(item => item.id === activeConversationId ? {
      ...item,
      title: text.slice(0, 18) || item.title,
      time: isEnglish ? 'Just now' : '刚刚',
      count: item.count + 1,
    } : item));
    setMessages(prev => [...prev, { id: Date.now(), type: 'user', text, sources, attachments, model: modelLabel }]);
    setTimeout(() => {
      setMessages(prev => [...prev, { id: Date.now()+1, type: 'ai', text: isEnglish ? `Confirmed. I will use ${modelLabel} and the selected sources to start the Autopic workflow.` : `指令已确认。将使用 ${modelLabel}，并从 [${selectedSources.join(', ')}] 采集数据，正在调度全栈流水线...` }]);
    }, 600);
    setTimeout(() => {
      setMessages(prev => [...prev, { id: Date.now()+2, type: 'pipeline', step: 0, status: 'running' }]);
    }, 1500);
  };

  const handleNewTask = () => {
    const id = `conv-${Date.now()}`;
    const title = isEnglish ? 'New task' : '开始新任务';
    setConversations(prev => [{ id, title, time: isEnglish ? 'Just now' : '刚刚', count: 1 }, ...prev]);
    setActiveConversationId(id);
    setMessages(createGreeting());
    setMobileHistoryOpen(false);
  };

  const handleSelectTask = (conversation) => {
    setActiveConversationId(conversation.id);
    setMobileHistoryOpen(false);
    setMessages(createGreeting());
  };

  const handleDeleteTask = (taskId) => {
    setConversations(prev => {
      const next = prev.filter(item => item.id !== taskId);
      const fallback = next[0]?.id || null;
      if (activeConversationId === taskId && fallback) {
        setActiveConversationId(fallback);
        setMessages(createGreeting());
      }
      return next;
    });
  };

  const renderHistoryPanel = (compact = historyCollapsed, showToggle = true) => (
    <>
      <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1'}`}>
        <button
          onClick={handleNewTask}
          className={`w-full flex items-center ${compact ? 'justify-center px-0 h-10' : 'justify-center gap-2 px-4'} rounded-xl border py-2.5 text-sm font-medium transition-colors ${isDark ? 'border-white/10 bg-white/5 text-zinc-100 hover:bg-white/10' : 'border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50'}`}
          title={isEnglish ? 'Start new task' : '开始新任务'}
        >
          <Icon name="plus" className="w-4 h-4" />
          {!compact && (isEnglish ? 'Start new task' : '开始新任务')}
        </button>
      </div>
      <div className={`mt-4 flex items-center justify-between ${compact ? 'justify-center' : ''}`}>
        {!compact && <span className={`text-[10px] font-bold uppercase tracking-widest ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>{isEnglish ? 'Tasks' : '任务'}</span>}
        {showToggle && (
          <button
            onClick={() => setHistoryCollapsed(!historyCollapsed)}
            className={`rounded-lg p-1.5 transition-colors ${compact ? 'hidden lg:block' : ''} ${isDark ? 'text-zinc-500 hover:bg-white/10 hover:text-zinc-100' : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900'}`}
            title={historyCollapsed ? (isEnglish ? 'Expand task list' : '展开任务列表') : (isEnglish ? 'Collapse task list' : '收起任务列表')}
          >
            <Icon name={historyCollapsed ? 'chevronRight' : 'chevronLeft'} className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className={`mt-3 space-y-1 overflow-y-auto ${compact ? '' : 'pr-1'}`}>
        {conversations.map(item => (
          <div key={item.id} className="group relative">
            <button
              onClick={() => handleSelectTask(item)}
              className={`w-full rounded-xl ${compact ? 'px-0 py-3 text-center' : 'px-3 py-2.5 text-left'} transition-colors ${activeConversationId === item.id ? isDark ? 'bg-white/10 text-zinc-100' : 'bg-zinc-100 text-zinc-900' : isDark ? 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100' : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'}`}
              title={item.title}
            >
              {compact ? (
                <Icon name="message" className="w-4 h-4 mx-auto" />
              ) : (
                <>
                  <span className="block truncate text-sm font-medium pr-8">{item.title}</span>
                  <span className="mt-1 block text-[11px] text-zinc-500">{item.time}</span>
                </>
              )}
            </button>
            {!compact && (
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  handleDeleteTask(item.id);
                }}
                className={`absolute right-2 top-2 rounded-md p-1 transition-colors ${isDark ? 'text-zinc-500 hover:bg-white/10 hover:text-zinc-100' : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900'}`}
                title={isEnglish ? 'Delete task' : '删除任务'}
              >
                <Icon name="trash" className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    </>
  );

  return (
    <div className={`flex h-[calc(100vh-64px)] relative transition-colors duration-300 ${isDark ? 'bg-[#09090b]' : 'bg-zinc-50'}`}>
      <button
        onClick={() => setMobileHistoryOpen(true)}
        className={`absolute left-0 top-5 z-30 h-9 w-9 rounded-r-lg border border-l-0 shadow-sm flex items-center justify-center transition-all duration-200 active:scale-95 ${isDark ? 'bg-white/10 border-white/15 text-zinc-200 hover:bg-white/15' : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`}
        title={isEnglish ? 'Open tasks' : '打开任务列表'}
      >
        <Icon name="layout" className="w-4 h-4" />
      </button>
      {mobileHistoryOpen && (
        <div className="fixed inset-0 z-50">
          <button className="drawer-backdrop absolute inset-0 bg-black/40" onClick={() => setMobileHistoryOpen(false)} aria-label="Close history" />
          <aside className={`drawer-panel absolute left-0 top-0 h-full w-[82vw] max-w-72 border-r px-4 py-5 shadow-2xl ${isDark ? 'bg-zinc-950 border-white/10' : 'bg-white border-zinc-200'}`}>
            <div className="mb-4 flex items-center justify-between">
              <span className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Work log' : '工作记录'}</span>
              <button onClick={() => setMobileHistoryOpen(false)} className={`rounded-lg p-1.5 ${isDark ? 'text-zinc-400 hover:bg-white/10' : 'text-zinc-500 hover:bg-zinc-100'}`}>
                <Icon name="close" className="w-4 h-4" />
              </button>
            </div>
            {renderHistoryPanel(false, false)}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:p-8">
        <div className="max-w-5xl mx-auto space-y-10 pb-24">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex gap-5 min-w-0 ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.type === 'ai' && !msg.isGreeting && (
                 <div className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${isDark ? 'border-white/10 bg-white/5 text-white' : 'border-zinc-200 bg-white text-zinc-900'}`}>
                   <Icon name="bot" className="w-4 h-4" />
                 </div>
              )}
              <div className={`min-w-0 ${msg.type === 'pipeline' || msg.isGreeting ? 'w-full max-w-full' : 'max-w-[85%]'} ${msg.type === 'user' ? 'order-1' : 'order-2'}`}>
                {msg.type === 'pipeline' ? (
                  <div className={`w-full max-w-[720px] border rounded-xl px-4 sm:px-6 py-2 mt-2 shadow-sm overflow-hidden ${isDark ? 'bg-white/5 border-white/10 text-zinc-100' : 'bg-white border-zinc-200'}`}>
                    <PipelineTracker steps={workflowSteps} currentStep={msg.step} status={msg.status} isDark={isDark} />
                  </div>
                ) : msg.isGreeting ? (
                  <h2 className={`text-3xl sm:text-4xl font-serif tracking-tight mt-8 mb-2 leading-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{msg.text}</h2>
                ) : (
                  <div className="flex flex-col items-end gap-2">
                    <div className={`px-5 py-3.5 text-sm leading-relaxed ${msg.type === 'user' ? isDark ? 'bg-white/10 text-zinc-100 rounded-2xl rounded-br-sm' : 'bg-zinc-100 text-zinc-900 rounded-2xl rounded-br-sm' : isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>
                      {msg.text}
                    </div>
                    {msg.type === 'user' && msg.sources && msg.sources.length > 0 && (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {msg.sources.map(s => <span key={s} className={`text-[10px] border px-2 py-0.5 rounded-full ${isDark ? 'bg-white/5 border-white/10 text-zinc-400' : 'bg-white border-zinc-200 text-zinc-500'}`}>{s}</span>)}
                        {msg.model && <span className="text-[10px] border px-2 py-0.5 rounded-full bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent)]">{msg.model}</span>}
                      </div>
                    )}
                    {msg.type === 'user' && msg.attachments && msg.attachments.length > 0 && (
                      <div className="flex flex-wrap justify-end gap-2 mt-1 max-w-[520px]">
                        {msg.attachments.map(file => (
                          <div key={file.id} className={`flex items-center gap-2 border rounded-xl px-2.5 py-2 text-xs ${isDark ? 'bg-white/5 border-white/10 text-zinc-300' : 'bg-white border-zinc-200 text-zinc-600'}`}>
                            {file.isImage && file.preview ? (
                              <img src={file.preview} alt={file.name} className="w-9 h-9 object-cover rounded-lg border border-white/40" />
                            ) : (
                              <Icon name="file" className="w-4 h-4 text-[var(--accent)]" />
                            )}
                            <span className="max-w-[140px] truncate">{file.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>
      </div>
      <AgentComposer isDark={isDark} isEnglish={isEnglish} tierLabel={tierLabel} onOpenSettings={onOpenSettings} onSend={handleComposerSend} />
      </div>
    </div>
  );
};
