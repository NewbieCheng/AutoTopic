// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Icon } from '../../components/ui/Icon';
import { SelectBox } from '../../components/ui/SelectBox';
import { getActiveModelConfig, loadModelSettings, validateInsightModelConfig } from '../../lib/modelSettings';
import { getXhsApi } from '../../lib/xhsApi';
import { XhsNoteViewer, getXhsCommentCount, getXhsImageSrc } from './XhsNoteViewer';
import { loadXhsSafetySettings, loadXhsSafetyUsage, saveXhsSafetyUsage } from '../../lib/xhsSafety';

const PerceptionTab = ({ isEnglish = false, isDark = false }) => {
  const [keyword, setKeyword] = useState('');
  const [isCollecting, setIsCollecting] = useState(false);
  const [results, setResults] = useState([]);
  const [useCustomSite, setUseCustomSite] = useState(false);
  const [customUrls, setCustomUrls] = useState([]);
  const [currentUrl, setCurrentUrl] = useState('');

  const handleAddUrl = () => {
    if (currentUrl && !customUrls.includes(currentUrl)) {
      setCustomUrls([...customUrls, currentUrl]);
      setCurrentUrl('');
    }
  };

  const handleRemoveUrl = (url) => {
    setCustomUrls(customUrls.filter(u => u !== url));
  };

  const handleCollect = () => {
    if(!keyword && !useCustomSite) return;
    setIsCollecting(true);
    setResults([]);
    setTimeout(() => {
      let mockResults = [
        { id: 1, title: '拒绝内卷！年轻人开始在职场上反向整顿', platform: '小红书', likes: '1.2w', comments: 842, topComments: 120, sentiment: '正向', time: '2小时前' },
        { id: 2, title: '月薪8千，每天到点下班是什么体验', platform: '抖音', likes: '4.5w', comments: 3201, topComments: 250, sentiment: '中性', time: '5小时前' },
        { id: 3, title: '【深度】为什么现在的公司留不住应届生了？', platform: 'B站', likes: '8k', comments: 156, topComments: 30, sentiment: '负向', time: '1天前' },
        { id: 4, title: '老板让我周末加班，我直接回了一句...', platform: '微博', likes: '2.1w', comments: 1204, topComments: 85, sentiment: '负向', time: '2天前' },
      ];
      
      if (useCustomSite && customUrls.length > 0) {
        customUrls.forEach((url, idx) => {
          mockResults.unshift({ id: `c-${idx}`, title: `[自定义提取] 提取自 ${url.substring(0, 15)}... 的长文内容`, platform: '指定网站', likes: '-', comments: '-', topComments: '-', sentiment: '中性', time: '刚刚' });
        });
      }
      
      setResults(mockResults);
      setIsCollecting(false);
    }, 1500);
  };

  return (
    <div className="space-y-8 animate-in fade-in">
      <header className={`border-b pb-5 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
        <h2 className={`text-2xl font-semibold tracking-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Collection and Materials' : '采集和素材'}</h2>
        <p className={`text-sm mt-2 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Capture hotlists, competitor posts, and deep comment data to support topic decisions.' : '抓取全网热榜、竞对爆文与深层评论数据，为选题提供真实佐证。'}</p>
      </header>

      {/* 采集控制台 */}
      <section className={`border p-6 rounded-xl ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
        <h3 className={`text-xs font-semibold mb-4 uppercase tracking-wider ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'New Scheduled Collection Task' : '新建定投采集任务'}</h3>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-4 mb-5">
          <input 
            type="text" 
            value={keyword}
            onChange={(e)=>setKeyword(e.target.value)}
            placeholder={isEnglish ? 'Enter an entity, topic, or keyword, e.g. workplace burnout / camping gear' : '输入实体标签、话题或关键词，例如：职场内卷 / 露营装备'} 
            className={`w-full min-w-0 border rounded-md px-4 py-2.5 text-sm focus:outline-none transition-colors ${isDark ? 'bg-black/20 border-white/10 text-zinc-100 placeholder:text-zinc-500 focus:border-white/30' : 'border-zinc-200 text-zinc-900 focus:border-zinc-900'}`}
          />
          <button 
            onClick={handleCollect}
            disabled={isCollecting}
            className="bg-zinc-900 text-white px-8 py-2.5 rounded-md text-sm font-medium flex items-center justify-center gap-2 hover:bg-zinc-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            {isCollecting ? <Icon name="loader" className="w-4 h-4" animate /> : <Icon name="search" className="w-4 h-4" />}
            {isCollecting ? (isEnglish ? 'Collecting signals...' : '信号抓取中...') : (isEnglish ? 'Run collection' : '执行采集')}
          </button>
        </div>
        <div className={`flex flex-col xl:flex-row xl:items-center gap-4 xl:gap-8 text-sm ${isDark ? 'text-zinc-200' : 'text-zinc-900'}`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-w-0">
            <span className="text-zinc-500 font-medium">{isEnglish ? 'Platforms' : '定向平台'}</span>
            <label className="flex items-center gap-1.5 whitespace-nowrap"><input type="checkbox" defaultChecked className="accent-zinc-900"/> {isEnglish ? 'Xiaohongshu' : '小红书'}</label>
            <label className="flex items-center gap-1.5 whitespace-nowrap"><input type="checkbox" defaultChecked className="accent-zinc-900"/> {isEnglish ? 'Douyin' : '抖音'}</label>
            <label className="flex items-center gap-1.5 whitespace-nowrap"><input type="checkbox" className="accent-zinc-900"/> {isEnglish ? 'Bilibili' : 'B站'}</label>
            {}
            <label className="flex items-center gap-1.5 whitespace-nowrap">
              <input type="checkbox" checked={useCustomSite} onChange={(e)=>setUseCustomSite(e.target.checked)} className="accent-zinc-900"/> {isEnglish ? 'Custom URL' : '指定网站'}
            </label>
          </div>
          <div className={`hidden xl:block w-px h-4 ${isDark ? 'bg-white/10' : 'bg-zinc-200'}`}></div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-w-0">
            <span className="text-zinc-500 font-medium">{isEnglish ? 'Depth' : '深度抓取'}</span>
            <label className="flex items-center gap-1.5 min-w-0"><input type="checkbox" defaultChecked className="accent-zinc-900"/> <span>{isEnglish ? 'Collect comment list (audience sentiment)' : '抓取评论列表 (提炼用户情绪)'}</span></label>
          </div>
        </div>

        {/* 独立的自定义网站多开管理面板 */}
        {useCustomSite && (
          <div className={`mt-5 p-5 border rounded-lg animate-in fade-in slide-in-from-top-2 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-zinc-50/50'}`}>
            <div className="flex items-center justify-between mb-4">
               <h4 className={`text-xs font-semibold uppercase tracking-wider flex items-center gap-2 ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>
                 <Icon name="search" className="w-4 h-4" /> {isEnglish ? 'Custom URL source manager' : '自定义网站数据源管理'}
               </h4>
               <span className={`text-[10px] text-zinc-500 border px-2 py-0.5 rounded ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-zinc-200'}`}>{isEnglish ? `${customUrls.length} sources added` : `已添加 ${customUrls.length} 个源`}</span>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-3 mb-4">
              <input
                type="text"
                value={currentUrl}
                onChange={(e) => setCurrentUrl(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddUrl()}
                placeholder={isEnglish ? 'Enter the full URL to collect, e.g. https://example.com/article' : '请输入需定投采集的完整网址，例如: https://example.com/article'}
                className={`w-full min-w-0 border rounded-md px-4 py-2.5 text-sm focus:outline-none transition-colors shadow-sm ${isDark ? 'bg-white/5 border-white/10 text-zinc-100 placeholder:text-zinc-500 focus:border-white/30' : 'bg-white border-zinc-200 focus:border-zinc-900'}`}
              />
              <button 
                onClick={handleAddUrl}
                className="px-6 py-2.5 bg-zinc-900 text-white rounded-md text-sm font-medium hover:bg-zinc-800 transition-colors shadow-sm whitespace-nowrap"
              >
                {isEnglish ? 'Add source' : '添加源'}
              </button>
            </div>

            {customUrls.length > 0 && (
              <div className={`border rounded-md p-2 max-h-48 overflow-y-auto ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-zinc-200'}`}>
                <table className="w-full text-left text-sm">
                  <tbody className="divide-y divide-zinc-100">
                    {customUrls.map((url, index) => (
                      <tr key={index} className={`group transition-colors ${isDark ? 'hover:bg-white/10' : 'hover:bg-zinc-50'}`}>
                        <td className={`px-3 py-2 truncate max-w-md font-mono text-xs ${isDark ? 'text-zinc-300' : 'text-zinc-600'}`}>{url}</td>
                        <td className="px-3 py-2 text-right">
                          <button 
                            onClick={() => handleRemoveUrl(url)}
                            className="text-zinc-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all p-1"
                            title={isEnglish ? 'Remove this source' : '移除此源'}
                          >
                            <Icon name="trash" className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {customUrls.length === 0 && (
              <div className={`border border-dashed rounded-md p-6 flex flex-col items-center justify-center text-zinc-400 ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-zinc-300'}`}>
                <Icon name="plus" className="w-6 h-6 mb-2 opacity-50" />
                <p className="text-xs">{isEnglish ? 'No custom sources yet. Add a URL above.' : '暂无自定义源，请在上方输入链接添加'}</p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 采集结果列表 */}
      {results.length > 0 && (
        <section className={`border rounded-xl overflow-hidden ${isDark ? 'bg-white/5 border-white/10' : 'bg-white border-zinc-200'}`}>
          <div className={`px-6 py-4 border-b flex justify-between items-center ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-zinc-50/50'}`}>
            <h3 className={`text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? `Collection results (${results.length})` : `本次采集结果 (共 ${results.length} 条)`}</h3>
            <button className="text-xs font-medium text-blue-600 hover:text-blue-800 bg-blue-50 px-3 py-1.5 rounded transition-colors">批量送入 AI 分析 →</button>
          </div>
          <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className={`${isDark ? 'bg-zinc-950 text-zinc-500 border-white/10' : 'bg-white text-zinc-400 border-zinc-200'} text-xs uppercase tracking-wider border-b`}>
              <tr>
                <th className="px-6 py-4 font-medium">{isEnglish ? 'Content title' : '内容标题'}</th>
                <th className="px-6 py-4 font-medium">{isEnglish ? 'Source' : '信源平台'}</th>
                <th className="px-6 py-4 font-medium">{isEnglish ? 'Engagement' : '互动核心指标'}</th>
                <th className="px-6 py-4 font-medium">{isEnglish ? 'Top comments' : '高赞评论'}</th>
                <th className="px-6 py-4 font-medium">{isEnglish ? 'Sentiment' : '评论情感初裁'}</th>
                <th className="px-6 py-4 font-medium text-right">{isEnglish ? 'Action' : '操作'}</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-white/10 text-zinc-300 bg-transparent' : 'divide-zinc-100 text-zinc-800 bg-white'}`}>
              {results.map(item => (
                <tr key={item.id} className={`${isDark ? 'hover:bg-white/10' : 'hover:bg-zinc-50/50'} transition-colors group cursor-pointer`}>
                  <td className={`px-6 py-4 font-medium max-w-[240px] truncate ${isDark ? 'group-hover:text-white' : 'group-hover:text-zinc-900'}`}>{item.title}</td>
                  <td className="px-6 py-4"><span className="px-2.5 py-1 bg-zinc-100 border border-zinc-200 rounded text-xs text-zinc-600">{item.platform}</span></td>
                  <td className="px-6 py-4 font-mono text-xs text-zinc-500">
                    <span className={isDark ? 'text-zinc-100' : 'text-zinc-900'}>{item.likes}</span> 赞 / <span className={isDark ? 'text-zinc-100' : 'text-zinc-900'}>{item.comments}</span> 评
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-zinc-500">
                    已抓取 <span className={`${isDark ? 'text-zinc-100' : 'text-zinc-900'} font-medium`}>{item.topComments}</span> 条
                  </td>
                  <td className="px-6 py-4">
                    <span className={`text-xs px-2.5 py-1 rounded border ${
                      item.sentiment==='正向' ? 'border-green-200 bg-green-50 text-green-700' : 
                      item.sentiment==='负向' ? 'border-red-200 bg-red-50 text-red-700' : 
                      'border-zinc-200 bg-zinc-50 text-zinc-600'}`}>
                      {item.sentiment}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                     <button className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors">查看原始数据</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      )}
    </div>
  );
};

const deriveKeywords = (note) => {
  const keyword = String(note.keyword || '').trim();
  return keyword ? [keyword] : [];
};

const metricValue = (value) => Number(value || 0);

const sortNotes = (notes, sortBy) => {
  const list = [...notes];
  if (sortBy === 'likes') return list.sort((a, b) => metricValue(b.likes) - metricValue(a.likes));
  if (sortBy === 'comments') return list.sort((a, b) => metricValue(getXhsCommentCount(b)) - metricValue(getXhsCommentCount(a)));
  if (sortBy === 'collects') return list.sort((a, b) => metricValue(b.collects) - metricValue(a.collects));
  if (sortBy === 'author') return list.sort((a, b) => String(a.author_name || '').localeCompare(String(b.author_name || ''), 'zh-Hans-CN'));
  return list.sort((a, b) => metricValue(b.id) - metricValue(a.id));
};

const InsightTab = ({ isEnglish = false, isDark = false, onOpenSettings = () => {}, librarySnapshot = null }) => {
  const [run, setRun] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [businessInfo, setBusinessInfo] = useState('');
  const [modelSettings, setModelSettings] = useState(() => loadModelSettings());

  const api = getXhsApi();
  const activeModel = getActiveModelConfig(modelSettings);
  const modelError = validateInsightModelConfig(activeModel);
  const canRun = !modelError && librarySnapshot?.noteIds?.length;
  const runIsActive = run && ['queued', 'preparing', 'analyzing_keywords', 'reducing_topics'].includes(run.status);

  useEffect(() => {
    const onModelSettingsChanged = (event) => setModelSettings(event.detail || loadModelSettings());
    window.addEventListener('autopic:modelSettingsChanged', onModelSettingsChanged);
    return () => window.removeEventListener('autopic:modelSettingsChanged', onModelSettingsChanged);
  }, []);

  const loadLatestRun = async () => {
    try {
      const latest = await api.getLatestInsightRun();
      if (latest) setRun(latest);
    } catch {}
  };

  useEffect(() => {
    loadLatestRun();
  }, []);

  useEffect(() => {
    if (!run?.run_id || !runIsActive) return undefined;
    const timer = window.setInterval(async () => {
      try {
        const next = await api.getInsightRun(run.run_id);
        setRun(next);
      } catch (pollError) {
        setError(pollError?.message || String(pollError));
      }
    }, 2000);
    return () => window.clearInterval(timer);
  }, [run?.run_id, runIsActive]);

  const startRun = async () => {
    if (modelError) {
      setError(modelError);
      return;
    }
    if (!librarySnapshot?.noteIds?.length) {
      setError(isEnglish ? 'No notes in the current library filter.' : '当前素材库筛选结果没有可分析的数据。');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await api.createInsightRun({
        note_ids: librarySnapshot.noteIds,
        include_comments: librarySnapshot.includeComments,
        filters_snapshot: librarySnapshot.filters,
        model_config: activeModel
      });
      const detail = await api.getInsightRun(created.run_id);
      setRun(detail);
      setSelectedTopic(null);
    } catch (runError) {
      setError(runError?.message || String(runError));
    } finally {
      setBusy(false);
    }
  };

  const stageLabels = {
    queued: isEnglish ? 'Queued' : '已排队',
    preparing: isEnglish ? 'Preparing dataset' : '预处理中',
    analyzing_keywords: isEnglish ? 'Analyzing keywords' : '关键词分析中',
    reducing_topics: isEnglish ? 'Ranking topics' : '汇总排序中',
    completed: isEnglish ? 'Completed' : '已完成',
    failed: isEnglish ? 'Failed' : '失败'
  };

  return (
    <div className="space-y-8 animate-in fade-in">
      <header className={`border-b pb-5 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
        <h2 className={`text-2xl font-semibold tracking-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'AI Insights and Topics' : 'AI 智能洞察与选题'}</h2>
        <p className={`mt-2 text-sm ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Analyze the current library filter with the default model and turn structured evidence into ranked topic ideas.' : '基于当前素材库筛选结果，用默认模型做结构化分析，并输出可落地的选题排序。'}</p>
      </header>

      {(error || run?.error) && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error || run?.error}
        </div>
      )}

      <section className={`rounded-xl border p-5 ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3">
            <div className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Run summary' : '任务配置摘要'}</div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className={`rounded-lg border px-4 py-3 text-sm ${isDark ? 'border-white/10 bg-black/20 text-zinc-200' : 'border-zinc-200 bg-zinc-50 text-zinc-700'}`}>
                <div className="text-xs text-zinc-500">{isEnglish ? 'Current filter' : '当前筛选条件'}</div>
                <div className="mt-1 font-medium">{librarySnapshot?.filters?.query || librarySnapshot?.filters?.keyword || (isEnglish ? 'No keyword filter' : '未设置关键词筛选')}</div>
                <div className="mt-1 text-xs text-zinc-500">{isEnglish ? `Category ${librarySnapshot?.filters?.category || 'all'} · Sort ${librarySnapshot?.filters?.sortBy || 'recent'}` : `分类 ${librarySnapshot?.filters?.category || 'all'} · 排序 ${librarySnapshot?.filters?.sortBy || 'recent'}`}</div>
              </div>
              <div className={`rounded-lg border px-4 py-3 text-sm ${isDark ? 'border-white/10 bg-black/20 text-zinc-200' : 'border-zinc-200 bg-zinc-50 text-zinc-700'}`}>
                <div className="text-xs text-zinc-500">{isEnglish ? 'Default model' : '默认模型'}</div>
                <div className="mt-1 font-medium">{activeModel?.name || (isEnglish ? 'Not configured' : '未配置')}</div>
                <div className="mt-1 text-xs text-zinc-500">{activeModel?.model || '-'}</div>
              </div>
              <div className={`rounded-lg border px-4 py-3 text-sm ${isDark ? 'border-white/10 bg-black/20 text-zinc-200' : 'border-zinc-200 bg-zinc-50 text-zinc-700'}`}>
                <div className="text-xs text-zinc-500">{isEnglish ? 'Sample size' : '样本量'}</div>
                <div className="mt-1 font-medium">{librarySnapshot?.noteIds?.length || 0} {isEnglish ? 'notes' : '条笔记'}</div>
              </div>
              <div className={`rounded-lg border px-4 py-3 text-sm ${isDark ? 'border-white/10 bg-black/20 text-zinc-200' : 'border-zinc-200 bg-zinc-50 text-zinc-700'}`}>
                <div className="text-xs text-zinc-500">{isEnglish ? 'Comments' : '评论补强'}</div>
                <div className="mt-1 font-medium">{librarySnapshot?.includeComments ? (isEnglish ? 'Included' : '已包含') : (isEnglish ? 'Disabled' : '未包含')}</div>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={startRun} disabled={busy || !canRun} className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${isDark ? 'bg-white text-zinc-950 hover:bg-zinc-200' : 'bg-zinc-900 text-white hover:bg-zinc-800'}`}>
              {busy || runIsActive ? <Icon name="loader" className="h-4 w-4" animate /> : <Icon name="sparkles" className="h-4 w-4" />}
              {run ? (isEnglish ? 'Re-run analysis' : '重新分析') : (isEnglish ? 'Start analysis' : '开始分析')}
            </button>
            <button onClick={loadLatestRun} className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`}>
              <Icon name="refresh" className="h-4 w-4" />
              {isEnglish ? 'View latest result' : '查看上次结果'}
            </button>
            {modelError && (
              <button onClick={() => onOpenSettings('models')} className="inline-flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-700 hover:bg-amber-100">
                <Icon name="settings" className="h-4 w-4" />
                {isEnglish ? 'Open model settings' : '去配置模型'}
              </button>
            )}
          </div>
        </div>
      </section>

      <section className={`rounded-xl border ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
        <div className={`border-b px-5 py-4 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
          <h3 className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Analysis progress' : '分析进度'}</h3>
        </div>
        <div className="grid gap-3 p-5 md:grid-cols-4">
          {['preparing', 'analyzing_keywords', 'reducing_topics', run?.status === 'failed' ? 'failed' : 'completed'].map((stage, index) => {
            const active = run?.progress?.stage === stage || run?.status === stage;
            const done = ['completed', 'failed'].includes(run?.status || '') || (stage === 'preparing' && ['analyzing_keywords', 'reducing_topics', 'completed'].includes(run?.status || '')) || (stage === 'analyzing_keywords' && ['reducing_topics', 'completed'].includes(run?.status || '')) || (stage === 'reducing_topics' && ['completed'].includes(run?.status || ''));
            return (
              <div key={`${stage}-${index}`} className={`rounded-lg border p-4 ${active ? (isDark ? 'border-white/20 bg-white/10' : 'border-zinc-900 bg-zinc-50') : isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-white'}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{stageLabels[stage]}</span>
                  {active ? <Icon name="loader" className="h-4 w-4" animate /> : done ? <Icon name="check" className="h-4 w-4 text-emerald-500" /> : <span className="h-4 w-4 rounded-full border border-zinc-300" />}
                </div>
                <p className={`mt-3 text-sm ${isDark ? 'text-zinc-300' : 'text-zinc-600'}`}>{active ? run?.progress?.message || '-' : (stage === 'completed' ? (isEnglish ? 'Waiting for a successful run.' : '等待成功任务结果。') : '-')}</p>
              </div>
            );
          })}
        </div>
      </section>

      {!!run?.keyword_results?.length && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className={`text-sm font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Keyword insights' : '关键词洞察'}</h3>
            <span className="text-xs text-zinc-500">{run.keyword_results.length} {isEnglish ? 'groups' : '个分组'}</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {run.keyword_results.map((item) => (
              <article key={item.keyword} className={`rounded-xl border p-5 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-white'}`}>
                <div className="flex items-center justify-between">
                  <h4 className={`text-lg font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{item.keyword}</h4>
                  <span className={`rounded-full border px-2.5 py-1 text-xs ${isDark ? 'border-white/10 text-zinc-300' : 'border-zinc-200 text-zinc-600'}`}>{item.note_count} 条</span>
                </div>
                <p className="mt-3 text-xs text-zinc-500">{isEnglish ? `Avg likes ${item.avg_likes} · Avg comments ${item.avg_comments} · Avg saves ${item.avg_collects}` : `平均赞 ${item.avg_likes} · 平均评 ${item.avg_comments} · 平均藏 ${item.avg_collects}`}</p>
                <div className="mt-4 space-y-3 text-sm">
                  <div>
                    <div className="font-medium text-zinc-500">{isEnglish ? 'Audience pains' : '用户痛点'}</div>
                    <p className={`mt-1 leading-6 ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>{item.audience_pains.join(' / ') || '-'}</p>
                  </div>
                  <div>
                    <div className="font-medium text-zinc-500">{isEnglish ? 'High-signal patterns' : '强信号表达'}</div>
                    <p className={`mt-1 leading-6 ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>{item.high_signal_patterns.join(' / ') || '-'}</p>
                  </div>
                  <div>
                    <div className="font-medium text-zinc-500">{isEnglish ? 'Comment signals' : '评论信号'}</div>
                    <p className={`mt-1 leading-6 ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>{item.comment_signals.join(' / ') || '-'}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {!!run?.top_topics?.length && (
        <section className="space-y-6">
          <div>
            <h3 className={`text-sm font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Ranked topic ideas' : '最终选题榜'}</h3>
            <p className="mt-1 text-xs text-zinc-500">{run.global_findings?.join(' · ')}</p>
          </div>
          <div className="grid gap-5 lg:grid-cols-3">
            {run.top_topics.map((topic, index) => (
              <button
                key={`${topic.title}-${index}`}
                onClick={() => setSelectedTopic(index)}
                className={`rounded-xl border p-5 text-left transition-all ${selectedTopic === index ? (isDark ? 'border-white bg-white text-zinc-950' : 'border-zinc-900 bg-zinc-900 text-white') : (isDark ? 'border-white/10 bg-black/20 text-zinc-100 hover:border-white/20' : 'border-zinc-200 bg-white hover:border-zinc-300')}`}
              >
                <div className="flex items-center justify-between">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${selectedTopic === index ? 'bg-zinc-800/20 text-current' : 'bg-zinc-100 text-zinc-500'}`}>Topic {index + 1}</span>
                  <span className={`text-xs font-mono ${selectedTopic === index ? 'text-current' : 'text-zinc-500'}`}>Score {topic.score}</span>
                </div>
                <h4 className="mt-4 text-lg font-semibold leading-7">{topic.title}</h4>
                <p className={`mt-3 text-sm leading-6 ${selectedTopic === index ? 'text-current' : isDark ? 'text-zinc-300' : 'text-zinc-600'}`}>{topic.angle}</p>
                <p className={`mt-3 text-xs leading-5 ${selectedTopic === index ? 'text-current' : 'text-zinc-500'}`}>{topic.evidence_summary}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {selectedTopic !== null && run?.top_topics?.[selectedTopic] && (
        <section className={`rounded-xl border overflow-hidden ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
          <div className={`border-b px-5 py-4 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-zinc-50'}`}>
            <h3 className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Business fusion' : '业务融合与指令下达'}</h3>
          </div>
          <div className="space-y-4 p-5">
            <div className={`rounded-lg border p-4 text-sm ${isDark ? 'border-white/10 bg-black/20 text-zinc-200' : 'border-zinc-200 bg-zinc-50 text-zinc-700'}`}>
              <div><span className="text-zinc-500">{isEnglish ? 'Why now: ' : '为什么现在做：'}</span>{run.top_topics[selectedTopic].why_now}</div>
              <div className="mt-2"><span className="text-zinc-500">{isEnglish ? 'Audience: ' : '目标受众：'}</span>{run.top_topics[selectedTopic].target_audience}</div>
              <div className="mt-2"><span className="text-zinc-500">{isEnglish ? 'Risk note: ' : '风险提醒：'}</span>{run.top_topics[selectedTopic].risk_note}</div>
            </div>
            <textarea
              value={businessInfo}
              onChange={(event) => setBusinessInfo(event.target.value)}
              className={`h-32 w-full resize-none rounded-lg border p-4 text-sm outline-none ${isDark ? 'border-white/10 bg-black/20 text-zinc-100 placeholder:text-zinc-500' : 'border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400'}`}
              placeholder={isEnglish ? 'Describe your positioning, tone, or conversion target.' : '补充你的人设、语气或转化目标，例如：5年 HR 经验，语气专业犀利，结尾顺带引出简历修改服务。'}
            />
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-zinc-500"><Icon name="bot" className="mr-1 inline h-3 w-3" />{isEnglish ? 'This topic is now ready for the creation workshop.' : '当前选题已可进入内容创作工坊继续生成。'}</p>
              <button className={`rounded-md px-4 py-2 text-sm font-medium ${isDark ? 'bg-white text-zinc-950 hover:bg-zinc-200' : 'bg-zinc-900 text-white hover:bg-zinc-800'}`}>{isEnglish ? 'Enter creation workshop' : '进入内容创作工坊 →'}</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

const CreationTab = () => {
  const [script, setScript] = useState(
    "【画面】\n主视角：博主坐在杂乱的办公桌前，无奈地看着堆积如山的文件，背景时钟指向晚上9点。滤镜偏冷色调。\n\n【配音】\n月薪八千，却干着两万的活，你是不是也陷入了这种‘伪精致’的内卷泥潭？\n\n【画面】\n切片素材：快速闪过商场橱窗里昂贵的包包、高级餐厅的账单，然后切回博主脸部特写（眼神坚定）。\n\n【配音】\n其实，真正的底气不是咬牙刷卡买来的名牌包，而是你敢于对无效加班说‘不’的议价权。\n\n【结尾互动】\n评论区告诉我，你上一次准点下班是什么时候？主页有我整理的《高情商拒绝加班话术手册》，建议打工人人手一份。"
  );

  return (
    <div className="h-full flex flex-col animate-in fade-in space-y-6">
      <header className="border-b border-zinc-200 pb-5 shrink-0">
        <h2 className="text-2xl font-semibold text-zinc-900 tracking-tight">内容创作工坊</h2>
        <p className="text-sm text-zinc-500 mt-2">AI 已生成初稿，您可在此精修分镜脚本并实时预览视觉成品。</p>
      </header>

      <div className="flex gap-8 flex-1 min-h-[500px]">
        {/* 左侧：脚本编辑器 */}
        <div className="flex-1 flex flex-col border border-zinc-200 rounded-xl bg-white overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-zinc-200 bg-zinc-50 flex justify-between items-center shrink-0">
            <span className="text-sm font-semibold text-zinc-900">分镜与台词精修</span>
            <div className="flex gap-2">
              <button className="px-3 py-1.5 border border-zinc-200 rounded text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition-colors">AI 润色文本</button>
              <button className="px-3 py-1.5 border border-zinc-200 rounded text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition-colors">提取关键帧</button>
            </div>
          </div>
          <textarea 
            className="flex-1 w-full p-6 resize-none outline-none text-sm text-zinc-800 leading-loose bg-transparent"
            value={script}
            onChange={(e) => setScript(e.target.value)}
          />
        </div>

        {/* 右侧：预览与渲染区 */}
        <div className="w-[420px] border border-zinc-200 rounded-xl bg-white flex flex-col shrink-0 shadow-sm">
          <div className="px-5 py-4 border-b border-zinc-200 bg-zinc-50 flex justify-between items-center shrink-0">
            <span className="text-sm font-semibold text-zinc-900">图文/视频预览资产</span>
            <span className="flex items-center gap-1.5 px-2.5 py-1 bg-green-50 text-green-700 rounded text-[10px] font-bold tracking-wider uppercase border border-green-200">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>渲染完成
            </span>
          </div>
          <div className="flex-1 p-6 flex flex-col items-center justify-center bg-zinc-100/50">
            {/* 模拟生成的封面图 */}
            <div className="w-full aspect-[9/16] bg-zinc-200 border border-zinc-300 rounded-lg flex flex-col items-center justify-center relative overflow-hidden group">
               <img src="https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=400&q=80" alt="mock" className="absolute inset-0 w-full h-full object-cover opacity-80 mix-blend-multiply grayscale" />
               <div className="relative z-10 flex flex-col items-center">
                 <Icon name="video" className="w-12 h-12 text-white mb-3 drop-shadow-md" />
                 <span className="text-sm text-white font-medium drop-shadow-md">Aiden 渲染成品预览</span>
               </div>
               
               {/* 模拟视频排版 */}
               <div className="absolute bottom-6 left-6 right-6 bg-white/95 backdrop-blur-sm p-4 rounded-lg shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-transform">
                 <h4 className="text-base font-bold text-zinc-900">拒绝无效内卷</h4>
                 <p className="text-xs text-zinc-600 mt-1 line-clamp-2">打工人的生存指南，今天你准点下班了吗？...</p>
               </div>
            </div>
          </div>
          <div className="p-5 border-t border-zinc-200 flex gap-4 shrink-0 bg-zinc-50">
            <button className="flex-1 border border-zinc-200 bg-white text-zinc-900 py-2.5 rounded-md text-sm font-medium hover:bg-zinc-100 transition-colors shadow-sm">重新生成排版</button>
            <button className="flex-1 bg-blue-600 text-white py-2.5 rounded-md text-sm font-medium hover:bg-blue-700 transition-colors shadow-sm flex justify-center items-center gap-2">送至发布队列 →</button>
          </div>
        </div>
      </div>
    </div>
  );
};

const EngageTab = ({ isDark = false }) => {
  return (
    <div className="space-y-8 animate-in fade-in">
      <header className={`border-b pb-5 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
        <h2 className={`text-2xl font-semibold tracking-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>监控与互动值守</h2>
        <p className={`text-sm mt-2 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>实时跟踪已发内容数据，AI 自动检测评论意图并执行预设回复策略。</p>
      </header>

      {/* 核心数据看板 */}
      <div className="grid grid-cols-4 gap-6">
        {[
          { label: '累计播放/阅读', value: '124.5K', trend: '+12%', color: 'text-zinc-900' },
          { label: '新增互动 (赞/藏)', value: '8,421', trend: '+5.2%', color: 'text-zinc-900' },
          { label: '待处理评论', value: '42', trend: '-2', color: 'text-red-600' },
          { label: 'AI 自动回复', value: '156', trend: '+24', color: 'text-blue-600' },
        ].map((stat, idx) => (
          <div key={idx} className={`border p-5 rounded-xl ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
            <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-3">{stat.label}</div>
            <div className="flex items-end gap-3">
              <span className={`text-3xl font-light ${stat.color}`}>{stat.value}</span>
              <span className="text-xs text-green-600 mb-1 font-medium">{stat.trend}</span>
            </div>
          </div>
        ))}
      </div>

      {/* 评论监控列表 */}
      <section className={`border rounded-xl overflow-hidden ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`}>
        <div className={`px-6 py-4 border-b flex justify-between items-center ${isDark ? 'border-white/10 bg-white/10' : 'border-zinc-200 bg-zinc-50'}`}>
          <h3 className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>最新高优评论 (需要关注)</h3>
          <span className={`flex items-center gap-2 text-xs font-medium ${isDark ? 'text-zinc-300' : 'text-zinc-600'}`}>
             <span className="relative flex h-2 w-2">
               <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
               <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
             </span>
             巡检进程运行中
          </span>
        </div>
        <div className={`divide-y ${isDark ? 'divide-white/10' : 'divide-zinc-100'}`}>
          {[
            { user: '打工人小王', text: '博主说的太对了，但是我老板天天盯着打卡记录，怎么破？', intent: '求助/提问', replyStatus: '待人工审核', draft: '小王你好，打卡记录是死的人是活的，可以看看我主页置顶的那篇《向上管理技巧》。' },
            { user: '不知名网友', text: '这就是在贩卖焦虑吧，现在哪有那么多不加班的公司。', intent: '质疑/负面', replyStatus: 'AI 已安抚', draft: '感谢您的声音，正是因为现状不易，我们才需要更多探讨如何改善环境的可能。' },
          ].map((comment, idx) => (
            <div key={idx} className={`p-6 transition-colors ${isDark ? 'hover:bg-white/5' : 'hover:bg-zinc-50'}`}>
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <span className={`font-medium text-sm ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{comment.user}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded border ${comment.intent.includes('负面') ? 'border-red-200 text-red-600 bg-red-50' : 'border-blue-200 text-blue-600 bg-blue-50'}`}>{comment.intent}</span>
                </div>
                <span className={`text-xs ${isDark ? 'text-zinc-500' : 'text-zinc-400'}`}>10分钟前</span>
              </div>
              <p className={`text-sm mb-4 ${isDark ? 'text-zinc-200' : 'text-zinc-700'}`}>{comment.text}</p>
              
              <div className={`border rounded-lg p-4 relative ${isDark ? 'bg-zinc-950/80 border-white/10' : 'bg-zinc-100/50 border-zinc-200'}`}>
                <div className={`absolute -top-2.5 left-4 px-1 text-[10px] font-bold tracking-wider uppercase ${isDark ? 'bg-zinc-950 text-zinc-400' : 'bg-white text-zinc-500'}`}>Aiden 拟定回复 - {comment.replyStatus}</div>
                <p className={`text-sm italic ${isDark ? 'text-zinc-200' : 'text-zinc-800'}`}>"{comment.draft}"</p>
                {comment.replyStatus === '待人工审核' && (
                  <div className={`flex gap-2 mt-3 pt-3 border-t ${isDark ? 'border-white/10' : 'border-zinc-200/60'}`}>
                    <button className="px-4 py-1.5 bg-[var(--accent)] text-white text-xs rounded font-medium hover:opacity-90">一键发送</button>
                    <button className={`px-4 py-1.5 border text-xs rounded font-medium transition-colors ${isDark ? 'border-white/10 text-zinc-300 hover:bg-white/10' : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'}`}>修改话术</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

const ReportTab = () => {
  return (
    <div className="space-y-8 animate-in fade-in max-w-4xl mx-auto">
      <header className="border-b border-zinc-200 pb-5 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-semibold text-zinc-900 tracking-tight">任务复盘报告</h2>
          <p className="text-sm text-zinc-500 mt-2">系统已自动提炼本次创作资产的表现摘要，可一键触达团队。</p>
        </div>
        <div className="flex gap-3">
          <button className="px-4 py-2 border border-zinc-200 rounded text-sm font-medium text-zinc-700 hover:bg-zinc-50 flex items-center gap-2"><Icon name="share" className="w-4 h-4"/> 导出 PDF</button>
          <button className="px-4 py-2 bg-zinc-900 text-white rounded text-sm font-medium hover:bg-zinc-800 flex items-center gap-2 shadow-sm"><Icon name="mail" className="w-4 h-4"/> 邮件发送老板</button>
        </div>
      </header>

      <div className="border border-zinc-200 rounded-xl bg-white shadow-sm p-10 font-serif">
         <div className="text-center mb-10 border-b border-zinc-200 pb-8">
           <h1 className="text-3xl font-bold text-zinc-900 mb-3 tracking-tight">内容运营高管摘要</h1>
           <p className="text-zinc-500 text-sm font-sans">生成时间: 2026-05-15 · 执行系统: No996_Autopic Agent V2</p>
         </div>

         <div className="space-y-8 font-sans">
            <div>
              <h3 className="text-lg font-semibold text-zinc-900 mb-3 border-l-4 border-zinc-900 pl-3">核心结论 (Executive Summary)</h3>
              <p className="text-sm text-zinc-700 leading-relaxed bg-zinc-50 p-4 rounded border border-zinc-100">
                本期针对“职场反内卷”话题的战役执行成功。通过定投抓取小红书与抖音共 345 条相关数据，精炼出高互动潜力的痛点选题。内容发布 24 小时内，全网累计触达 <strong>12.4万</strong> 人次，核心业务（简历修改课程）转化率较上周提升 <strong>14%</strong>。
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 mb-3 uppercase tracking-wider text-zinc-500">关键漏斗指标</h3>
                <ul className="space-y-3 text-sm text-zinc-700">
                  <li className="flex justify-between border-b border-zinc-100 pb-2"><span>采集信号样本量</span> <span className="font-mono font-medium">345 / 1,200 (条/评)</span></li>
                  <li className="flex justify-between border-b border-zinc-100 pb-2"><span>完播率 (视频)</span> <span className="font-mono font-medium text-green-600">42.5%</span></li>
                  <li className="flex justify-between border-b border-zinc-100 pb-2"><span>AI 介入回复率</span> <span className="font-mono font-medium">85%</span></li>
                  <li className="flex justify-between border-b border-zinc-100 pb-2"><span>转化线索数</span> <span className="font-mono font-medium font-bold text-zinc-900">42 笔</span></li>
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 mb-3 uppercase tracking-wider text-zinc-500">洞察优化建议</h3>
                <ul className="list-disc pl-4 space-y-2 text-sm text-zinc-700">
                  <li>评论区对于“向上管理”的话题需求强烈，建议列为下期选题库高优项。</li>
                  <li>B站端的转化率低于预期，建议下期视频在 B站 增加专门的片尾引导口播。</li>
                  <li>负面情感占比 12%，已通过 AI 自动安抚话术控制在安全范围内。</li>
                </ul>
              </div>
            </div>
         </div>
      </div>
    </div>
  );
};

const XhsCollectionTab = ({ isEnglish = false, isDark = false, onOpenSettings = () => {}, collectionSubtab = 'collect', onLibrarySnapshotChange = () => {} }) => {
  const [service, setService] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedPlatformIds, setSelectedPlatformIds] = useState(['xhs']);
  const [showPlatformMenu, setShowPlatformMenu] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [urlText, setUrlText] = useState('');
  const [fetchComments, setFetchComments] = useState(false);
  const [mode, setMode] = useState('search');
  const [sortTypeChoice, setSortTypeChoice] = useState('0');
  const [noteType, setNoteType] = useState('0');
  const [noteTime, setNoteTime] = useState('0');
  const [maxNotes, setMaxNotes] = useState('10');
  const [results, setResults] = useState([]);
  const [notes, setNotes] = useState([]);
  const [noteQuery, setNoteQuery] = useState('');
  const [libraryKeyword, setLibraryKeyword] = useState('');
  const [libraryCategory, setLibraryCategory] = useState('all');
  const [librarySortBy, setLibrarySortBy] = useState('recent');
  const [selectedNote, setSelectedNote] = useState(null);
  const [libraryView, setLibraryView] = useState('table');
  const [exportFormat, setExportFormat] = useState('csv');
  const [exportDir, setExportDir] = useState('');
  const [xhsSafetySettings, setXhsSafetySettings] = useState(() => loadXhsSafetySettings());
  const [xhsSafetyTick, setXhsSafetyTick] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const api = getXhsApi();
  const card = `border rounded-xl ${isDark ? 'border-white/10 bg-white/5' : 'border-zinc-200 bg-white'}`;
  const input = `w-full min-w-0 border rounded-md px-3 py-2 text-sm focus:outline-none transition-colors ${isDark ? 'bg-black/20 border-white/10 text-zinc-100 placeholder:text-zinc-500 focus:border-white/30' : 'border-zinc-200 text-zinc-900 focus:border-zinc-900'}`;
  const button = `inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${isDark ? 'bg-white text-zinc-950 hover:bg-zinc-200' : 'bg-zinc-900 text-white hover:bg-zinc-800'}`;
  const ghostButton = `inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`;

  const run = async (fn, successText = '') => {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const value = await fn();
      if (successText) setStatus(successText);
      return value;
    } catch (err) {
      setError(err?.message || String(err));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const refreshAll = async () => {
    const health = await api.health().catch((err) => ({ error: err.message }));
    setService(health);
    const accountPayload = await api.listAccounts().catch(() => ({ items: [] }));
    setAccounts(accountPayload.items || []);
    if (!selectedAccountId && accountPayload.items?.[0]) setSelectedAccountId(String(accountPayload.items[0].id));
    const notePayload = await api.listNotes({ q: noteQuery, page_size: 200 }).catch(() => ({ items: [] }));
    setNotes(notePayload.items || []);
  };

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    const onSettingsChanged = (event) => setXhsSafetySettings(event.detail || loadXhsSafetySettings());
    window.addEventListener('autopic:xhsSafetySettingsChanged', onSettingsChanged);
    const timer = window.setInterval(() => setXhsSafetyTick(Date.now()), 30000);
    return () => {
      window.removeEventListener('autopic:xhsSafetySettingsChanged', onSettingsChanged);
      window.clearInterval(timer);
    };
  }, []);

  const crawl = async () => {
    if (!selectedPlatformIds.includes('xhs')) {
      setError(isEnglish ? 'Select Xiaohongshu to run collection. Other selected platforms are reserved.' : '请至少选择小红书执行采集，其他已选平台为后续接入预留。');
      return;
    }
    await run(async () => {
      const requestedMaxNotes = Number(maxNotes || 20);
      const skippedAccounts = new Set();
      const routePool = xhsSafetySettings.autoRouteAccounts ? accounts : accounts.filter((account) => String(account.id) === String(selectedAccountId));
      let routed = pickRoutedAccount(routePool, selectedAccountId, xhsSafetySettings, skippedAccounts);
      if (!routed) throw new Error(isEnglish ? 'No usable Xiaohongshu account. All accounts are cooling down, over quota, or unavailable.' : '没有可用的小红书账号：账号可能处于冷却、额度已满或状态不可用。');
      let payload = null;
      let lastError = null;
      for (let attempt = 0; attempt < Math.max(1, accounts.length); attempt += 1) {
        const accountId = Number(routed.account.id);
        const accountKey = String(routed.account.id);
        const safetyUsage = loadXhsSafetyUsage(accountKey);
        const remainingDaily = Math.max(0, Number(xhsSafetySettings.dailyLimit || 200) - Number(safetyUsage.collected || 0));
        const effectiveMaxNotes = xhsSafetySettings.enabled
          ? Math.max(1, Math.min(requestedMaxNotes, Number(xhsSafetySettings.singleRunLimit || 20), remainingDaily))
          : requestedMaxNotes;
        try {
          payload = mode === 'search'
            ? await api.crawlSearch({
                account_id: accountId,
                keyword,
                pages: Math.max(1, Math.ceil(effectiveMaxNotes / 20)),
                max_notes: effectiveMaxNotes,
                sort_type_choice: Number(sortTypeChoice),
                note_type: Number(noteType),
                note_time: Number(noteTime),
                note_range: 0,
                pos_distance: 0,
                fetch_comments: fetchComments,
                save_to_library: true
              })
            : await api.crawlUrls({ account_id: accountId, urls: urlText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, xhsSafetySettings.enabled ? effectiveMaxNotes : undefined), fetch_comments: fetchComments, save_to_library: true });
          setSelectedAccountId(String(accountId));
          if (xhsSafetySettings.enabled) {
            const count = (payload?.saved_items?.length ? payload.saved_items : payload?.items || []).length;
            saveXhsSafetyUsage(accountKey, {
              collected: Number(safetyUsage.collected || 0) + Number(count || 0),
              lastRunAt: Date.now()
            });
            setXhsSafetyTick(Date.now());
          }
          break;
        } catch (error) {
          lastError = error;
          const message = error?.message || String(error);
          if (!isRoutableXhsError(message)) throw error;
          skippedAccounts.add(String(accountId));
          saveXhsSafetyUsage(accountKey, { lastRunAt: Date.now(), blockedReason: message });
          routed = xhsSafetySettings.autoRouteAccounts ? pickRoutedAccount(routePool, selectedAccountId, xhsSafetySettings, skippedAccounts) : null;
          if (!routed) break;
        }
      }
      if (!payload) throw lastError || new Error(isEnglish ? 'No usable account remained after routing.' : '自动切换后仍没有可用账号。');
      const items = payload.saved_items?.length ? payload.saved_items : payload.items || [];
      setResults(items);
      await refreshAll();
    }, isEnglish ? 'Collection finished and saved to library.' : '采集完成，已保存到内容库。');
  };

  const openNote = async (noteId) => {
    const detail = await run(() => api.getNote(noteId));
    if (detail) setSelectedNote(detail);
  };

  const exportSelected = async () => {
    const ids = notes.map((note) => note.id);
    if (!ids.length) return;
    const payload = await run(() => api.exportNotes({ note_ids: ids, format: exportFormat, export_dir: exportDir.trim() || undefined }));
    if (payload?.file_path) setStatus(isEnglish ? `Exported to ${payload.file_path}` : `已导出到 ${payload.file_path}`);
  };

  const platformMeta = [
    {
      id: 'xhs',
      name: isEnglish ? 'Xiaohongshu' : '小红书',
      status: service?.ok ? (accounts.length ? (isEnglish ? 'Ready' : '可采集') : (isEnglish ? 'Needs account' : '需授权')) : (isEnglish ? 'Backend offline' : '后端离线'),
      tone: service?.ok && accounts.length ? 'ready' : 'warn',
      supported: true
    },
    { id: 'douyin', name: isEnglish ? 'Douyin' : '抖音', status: isEnglish ? 'Reserved' : '待接入', tone: 'later', supported: false },
    { id: 'bilibili', name: isEnglish ? 'Bilibili' : 'B站', status: isEnglish ? 'Needs connector' : '待接入', tone: 'later', supported: false },
    { id: 'other', name: isEnglish ? 'Other platforms' : '其他平台', status: isEnglish ? 'Reserved' : '待接入', tone: 'later', supported: false }
  ];
  const workspaceTab = collectionSubtab === 'library' ? 'library' : collectionSubtab === 'accounts' ? 'accounts' : 'tasks';
  const selectedPlatforms = platformMeta.filter((item) => selectedPlatformIds.includes(item.id));
  const hasRunnablePlatform = selectedPlatforms.some((item) => item.supported);
  const reservedPlatforms = selectedPlatforms.filter((item) => !item.supported);
  const platformSummary = selectedPlatforms.length ? selectedPlatforms.map((item) => item.name).join('、') : (isEnglish ? 'None selected' : '未选择');
  const pageTitle = workspaceTab === 'library'
    ? (isEnglish ? 'Material Library' : '素材库')
    : workspaceTab === 'accounts'
      ? (isEnglish ? 'Platform Status' : '平台状态')
      : (isEnglish ? 'Collection' : '采集');
  const sortOptions = [
    { value: '0', zh: '综合排序', en: 'General' },
    { value: '1', zh: '最新', en: 'Latest' },
    { value: '2', zh: '最多点赞', en: 'Most liked' },
    { value: '3', zh: '最多评论', en: 'Most comments' },
    { value: '4', zh: '最多收藏', en: 'Most saved' }
  ];
  const typeOptions = [
    { value: '0', zh: '不限类型', en: 'Any type' },
    { value: '1', zh: '视频笔记', en: 'Video notes' },
    { value: '2', zh: '普通笔记', en: 'Normal notes' }
  ];
  const timeOptions = [
    { value: '0', zh: '不限时间', en: 'Any time' },
    { value: '1', zh: '一天内', en: 'Last day' },
    { value: '2', zh: '一周内', en: 'Last week' },
    { value: '3', zh: '半年内', en: 'Last 6 months' }
  ];
  const toSelectOptions = (items) => items.map((option) => ({ value: option.value, label: isEnglish ? option.en : option.zh }));
  const accountOptions = accounts.map((account) => ({
    value: String(account.id),
    label: `${account.nickname || `Account ${account.id}`} · ${account.status}`
  }));
  const activeSafetyUsage = loadXhsSafetyUsage(selectedAccountId || 'default');
  const safetyRemaining = Math.max(0, Number(xhsSafetySettings.dailyLimit || 200) - Number(activeSafetyUsage.collected || 0));
  const safetyWaitMs = Number(xhsSafetySettings.minIntervalMinutes || 3) * 60 * 1000 - (xhsSafetyTick - Number(activeSafetyUsage.lastRunAt || 0));
  const safetyCooldownMinutes = activeSafetyUsage.lastRunAt && safetyWaitMs > 0 ? Math.ceil(safetyWaitMs / 60000) : 0;
  const safetySummary = xhsSafetySettings.enabled
    ? (isEnglish
        ? `Safe mode on · ${activeSafetyUsage.collected || 0}/${xhsSafetySettings.dailyLimit} today · ${xhsSafetySettings.minIntervalMinutes}-${xhsSafetySettings.maxIntervalMinutes} min interval${xhsSafetySettings.autoRouteAccounts ? ' · auto routing' : ''}`
        : `安全采集已开启 · 今日 ${activeSafetyUsage.collected || 0}/${xhsSafetySettings.dailyLimit} · 建议 ${xhsSafetySettings.minIntervalMinutes}-${xhsSafetySettings.maxIntervalMinutes} 分钟/次${xhsSafetySettings.autoRouteAccounts ? ' · 自动切号' : ''}`)
    : (isEnglish ? 'Safe mode off' : '安全采集已关闭');
  const commentStrategyText = isEnglish
    ? 'Comments collect only the first page and prioritize top comments. Core note data finishes first, then comments continue in the background with random intervals.'
    : '评论只抓第一页，优先抓前排评论。先完成笔记主体采集，再补评论，评论部分按随机间隔慢慢采集。';
  const libraryCategoryOptions = [
    { value: 'all', label: isEnglish ? 'All types' : '全部类型' },
    { value: 'high-like', label: isEnglish ? 'High likes' : '高赞' },
    { value: 'high-comment', label: isEnglish ? 'High comments' : '高评' },
    { value: 'high-save', label: isEnglish ? 'High saves' : '高藏' }
  ];
  const librarySortOptions = [
    { value: 'recent', label: isEnglish ? 'Latest first' : '最新入库' },
    { value: 'likes', label: isEnglish ? 'Likes' : '按点赞' },
    { value: 'comments', label: isEnglish ? 'Comments' : '按评论' },
    { value: 'collects', label: isEnglish ? 'Saves' : '按收藏' },
    { value: 'author', label: isEnglish ? 'Author' : '按作者' }
  ];
  const keywordPool = Array.from(new Set(notes.flatMap((note) => deriveKeywords(note)))).slice(0, 20);
  const filteredNotes = sortNotes(
    notes.filter((note) => {
      const likes = metricValue(note.likes);
      const comments = metricValue(getXhsCommentCount(note));
      const collects = metricValue(note.collects);
      const keywords = deriveKeywords(note);
      const categoryPass = libraryCategory === 'all'
        || (libraryCategory === 'high-like' && likes >= 500)
        || (libraryCategory === 'high-comment' && comments >= 100)
        || (libraryCategory === 'high-save' && collects >= 100);
      const keywordPass = !libraryKeyword || keywords.includes(libraryKeyword);
      return categoryPass && keywordPass;
    }),
    librarySortBy
  );

  useEffect(() => {
    onLibrarySnapshotChange({
      noteIds: filteredNotes.map((note) => note.id).filter(Boolean),
      includeComments: true,
      filters: {
        query: noteQuery,
        category: libraryCategory,
        sortBy: librarySortBy,
        keyword: libraryKeyword
      }
    });
  }, [filteredNotes, noteQuery, libraryCategory, librarySortBy, libraryKeyword, onLibrarySnapshotChange]);

  return (
    <div className="space-y-6 animate-in fade-in">
      <header className={`border-b pb-5 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className={`text-2xl font-semibold tracking-tight ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{pageTitle}</h2>
            <p className={`text-sm mt-2 ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>{isEnglish ? 'Collect platform content, manage materials, and check platform availability.' : '执行平台采集、管理素材库，并查看平台可用状态。'}</p>
          </div>
          <div className={`shrink-0 rounded-full border px-3 py-1 text-xs ${service?.ok ? 'border-emerald-300 text-emerald-600 bg-emerald-50' : isDark ? 'border-white/10 text-zinc-400' : 'border-zinc-200 text-zinc-500'}`}>
            {service?.ok ? (isEnglish ? 'Collection backend online' : '采集后端在线') : (isEnglish ? 'Checking backend...' : '正在检查后端...')}
          </div>
        </div>
      </header>

      {(error || status) && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${error ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          {error || status}
        </div>
      )}

      {workspaceTab === 'tasks' && (
        <section className={`${card} overflow-visible p-3 shadow-sm ${isDark ? 'shadow-black/20' : 'shadow-zinc-200/60'}`}>
          <div className={`grid gap-2 rounded-xl p-2 lg:grid-cols-[210px_176px_minmax(0,1fr)_auto] lg:items-center ${isDark ? 'bg-white/5' : 'bg-zinc-50/80'}`}>
            <div className="relative">
                <button
                  onClick={() => setShowPlatformMenu((value) => !value)}
                  className={`flex h-12 w-full items-center justify-between rounded-lg border px-3 text-left text-sm shadow-sm ${isDark ? 'border-white/10 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-900'}`}
                >
                  <span className="min-w-0">
                    <span className="block text-[10px] leading-none text-zinc-400">{isEnglish ? 'Platform' : '平台'}</span>
                    <span className="mt-1 block truncate">{platformSummary}</span>
                  </span>
                  <Icon name="chevronDown" className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform ${showPlatformMenu ? 'rotate-180' : ''}`} />
                </button>
                {showPlatformMenu && (
                  <div className={`absolute left-0 right-0 top-full z-30 mt-2 rounded-xl border p-2 shadow-xl ${isDark ? 'border-white/10 bg-zinc-950 text-zinc-100 shadow-black/40' : 'border-zinc-200 bg-white text-zinc-900'}`}>
                    {platformMeta.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setSelectedPlatformIds((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm ${selectedPlatformIds.includes(item.id) ? isDark ? 'bg-white/10 text-zinc-100' : 'bg-zinc-100 text-zinc-900' : isDark ? 'text-zinc-400 hover:bg-white/10' : 'text-zinc-600 hover:bg-zinc-50'}`}
                      >
                        <span>{item.name}</span>
                        {selectedPlatformIds.includes(item.id) && <Icon name="check" className="h-4 w-4" />}
                      </button>
                    ))}
                  </div>
                )}
            </div>

            <div>
              <div className={`grid h-12 grid-cols-2 gap-1 rounded-lg border p-1 shadow-sm ${isDark ? 'border-white/10 bg-zinc-950' : 'border-zinc-200 bg-white'}`}>
                <button onClick={() => setMode('search')} className={`rounded-md px-3 text-sm font-medium transition-colors ${mode === 'search' ? isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white' : 'text-zinc-500 hover:bg-zinc-50'}`}>{isEnglish ? 'Keyword' : '关键词'}</button>
                <button onClick={() => setMode('urls')} className={`rounded-md px-3 text-sm font-medium transition-colors ${mode === 'urls' ? isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white' : 'text-zinc-500 hover:bg-zinc-50'}`}>{isEnglish ? 'Links' : '链接'}</button>
              </div>
            </div>

            <div>
              {mode === 'search' ? (
                <input value={keyword} onChange={(event) => setKeyword(event.target.value)} className={`${input} h-12 shadow-sm`} placeholder={isEnglish ? 'Enter keyword, e.g. workplace burnout' : '输入关键词，例如：职场内卷'} />
              ) : (
                <textarea value={urlText} onChange={(event) => setUrlText(event.target.value)} className={`${input} h-12 resize-none py-3 leading-5 shadow-sm focus:h-24 focus:resize-y`} placeholder={isEnglish ? 'Paste note links. Press Enter for multiple lines.' : '粘贴笔记链接，回车可输入多行'} />
              )}
            </div>

            <div className="flex gap-2">
              <button className={`${button} h-12 min-w-32 shadow-sm`} onClick={crawl} disabled={busy || !hasRunnablePlatform || !selectedAccountId || (mode === 'search' ? !keyword.trim() : !urlText.trim())}>
                {busy ? <Icon name="loader" className="w-4 h-4" animate /> : <Icon name="search" className="w-4 h-4" />}
                {busy ? (isEnglish ? 'Collecting' : '采集中') : (isEnglish ? 'Collect' : '开始采集')}
              </button>
            </div>
          </div>

          <div className={`mt-2 flex flex-wrap items-center justify-between gap-2 px-2 text-xs ${isDark ? 'text-zinc-400' : 'text-zinc-500'}`}>
            <div className="flex flex-wrap items-center gap-3">
              <span>{hasRunnablePlatform ? (isEnglish ? 'Ready' : '可执行') : (isEnglish ? 'Select Xiaohongshu' : '请选择小红书')}</span>
              <span className={`rounded-full border px-2.5 py-1 ${xhsSafetySettings.enabled ? isDark ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200' : 'border-emerald-200 bg-emerald-50 text-emerald-700' : isDark ? 'border-white/10 bg-white/5 text-zinc-400' : 'border-zinc-200 bg-zinc-50 text-zinc-500'}`}>
                {safetySummary}{safetyCooldownMinutes ? (isEnglish ? ` · cooldown ${safetyCooldownMinutes}m` : ` · 冷却 ${safetyCooldownMinutes} 分钟`) : ''}
              </span>
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={fetchComments} onChange={(event) => setFetchComments(event.target.checked)} className="accent-zinc-900" />
                {isEnglish ? 'Comments' : '评论'}
              </label>
              <span className={`rounded-full border px-2.5 py-1 ${isDark ? 'border-white/10 bg-white/5 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-600'}`}>
                {commentStrategyText}
              </span>
              {mode === 'search' && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-32">
                    <SelectBox options={toSelectOptions(sortOptions)} value={sortTypeChoice} onChange={setSortTypeChoice} isDark={isDark} />
                  </div>
                  <div className="w-32">
                    <SelectBox options={toSelectOptions(typeOptions)} value={noteType} onChange={setNoteType} isDark={isDark} />
                  </div>
                  <div className="w-32">
                    <SelectBox options={toSelectOptions(timeOptions)} value={noteTime} onChange={setNoteTime} isDark={isDark} />
                  </div>
                  <label className="inline-flex items-center gap-1.5">
                    <span>{isEnglish ? 'Limit' : '条数'}</span>
                    <input value={maxNotes} onChange={(event) => setMaxNotes(event.target.value.replace(/\D/g, '').slice(0, 3))} className={`h-9 w-16 rounded-md border px-2 text-xs outline-none ${isDark ? 'border-white/10 bg-zinc-950 text-zinc-100' : 'border-zinc-200 bg-white text-zinc-700'}`} />
                  </label>
                </div>
              )}
              {reservedPlatforms.length > 0 && <span>{isEnglish ? `Reserved: ${reservedPlatforms.map((item) => item.name).join(', ')}` : `预留：${reservedPlatforms.map((item) => item.name).join('、')}`}</span>}
              {xhsSafetySettings.enabled && <span>{isEnglish ? `Remaining safe quota: ${safetyRemaining}` : `安全剩余额度：${safetyRemaining}`}</span>}
            </div>
            {accounts.length ? (
              <div className="w-64 max-w-full">
                <SelectBox options={accountOptions} value={selectedAccountId} onChange={setSelectedAccountId} isDark={isDark} />
              </div>
            ) : (
              <button className="font-medium text-[var(--accent)]" onClick={() => onOpenSettings('social')}>{isEnglish ? 'Authorize account' : '去授权账号'}</button>
            )}
          </div>
        </section>
      )}

      {workspaceTab === 'tasks' && results.length > 0 && (
        <section className={`${card} overflow-hidden`}>
          <div className={`border-b px-5 py-3 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
            <h3 className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? `Collection results (${results.length})` : `本次采集结果（${results.length}）`}</h3>
          </div>
          <XhsNoteTable notes={results} isDark={isDark} onOpen={openNote} />
        </section>
      )}

      {workspaceTab === 'library' && <section className={`${card} overflow-hidden`}>
        <div className={`space-y-4 border-b px-5 py-4 ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
          <div className="flex flex-wrap items-center gap-3">
          <div>
            <h3 className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? `Material library (${notes.length})` : `素材库（${notes.length}）`}</h3>
          </div>
          <input value={noteQuery} onChange={(event) => setNoteQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && refreshAll()} className={`${input} h-10 flex-1 min-w-56`} placeholder={isEnglish ? 'Search library' : '搜索内容库'} />
          <div className="w-24">
              <SelectBox options={[{ value: 'csv', label: 'CSV' }, { value: 'json', label: 'JSON' }]} value={exportFormat} onChange={setExportFormat} isDark={isDark} />
          </div>
          <input value={exportDir} onChange={(event) => setExportDir(event.target.value)} className={`${input} h-10 w-52`} placeholder={isEnglish ? 'Export folder' : '保存目录'} />
          <div className={`grid h-10 grid-cols-2 rounded-md border p-1 ${isDark ? 'border-white/10 bg-zinc-950' : 'border-zinc-200 bg-zinc-50'}`}>
            <button onClick={() => setLibraryView('table')} className={`rounded px-3 text-xs font-medium ${libraryView === 'table' ? isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white' : 'text-zinc-500'}`}>{isEnglish ? 'Table' : '表格'}</button>
            <button onClick={() => setLibraryView('cards')} className={`rounded px-3 text-xs font-medium ${libraryView === 'cards' ? isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white' : 'text-zinc-500'}`}>{isEnglish ? 'Cards' : '卡片'}</button>
          </div>
          <button className={`${ghostButton} h-10`} onClick={refreshAll}>{isEnglish ? 'Search' : '搜索'}</button>
          <button className={`${ghostButton} h-10`} onClick={exportSelected}>{isEnglish ? 'Export' : '导出'}</button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-36">
              <SelectBox options={librarySortOptions} value={librarySortBy} onChange={setLibrarySortBy} isDark={isDark} />
            </div>
            <div className="w-32">
              <SelectBox options={libraryCategoryOptions} value={libraryCategory} onChange={setLibraryCategory} isDark={isDark} />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setLibraryKeyword('')}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${!libraryKeyword ? isDark ? 'border-white bg-white text-zinc-950' : 'border-zinc-900 bg-zinc-900 text-white' : isDark ? 'border-white/10 text-zinc-300 hover:bg-white/10' : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'}`}
              >
                {isEnglish ? 'All keywords' : '全部关键词'}
              </button>
              {keywordPool.map((item) => (
                <button
                  key={item}
                  onClick={() => setLibraryKeyword(item)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${libraryKeyword === item ? isDark ? 'border-white bg-white text-zinc-950' : 'border-zinc-900 bg-zinc-900 text-white' : isDark ? 'border-white/10 text-zinc-300 hover:bg-white/10' : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50'}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>
        {libraryView === 'table'
          ? <XhsNoteTable notes={filteredNotes} isDark={isDark} onOpen={openNote} />
          : <XhsNoteCards notes={filteredNotes} isDark={isDark} onOpen={openNote} />}
      </section>}

      {workspaceTab === 'accounts' && (
        <section className={`${card} p-5 space-y-4`}>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{isEnglish ? 'Platform account status' : '平台账号状态'}</h3>
              <p className="mt-1 text-xs text-zinc-500">{isEnglish ? 'This page is read-only. Authorize or update accounts from Settings.' : '这里仅展示可用性，登录授权与账号维护统一放在设置页。'}</p>
            </div>
            <div className="flex gap-2">
              <button className={ghostButton} onClick={refreshAll} disabled={busy}><Icon name="refresh" className="w-4 h-4" />{isEnglish ? 'Refresh' : '刷新'}</button>
              <button className={button} onClick={() => onOpenSettings('social')}>{isEnglish ? 'Open settings' : '去设置授权'}</button>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {platformMeta.map((item) => (
              <div key={item.id} className={`rounded-xl border p-4 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-zinc-50'}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{item.name}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] ${item.tone === 'ready' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : item.tone === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-700' : isDark ? 'border-white/10 text-zinc-400' : 'border-zinc-200 bg-white text-zinc-500'}`}>{item.status}</span>
                </div>
                <p className="mt-2 text-xs text-zinc-500">{item.id === 'xhs' ? `${accounts.length} ${isEnglish ? 'account(s)' : '个账号'}` : (isEnglish ? 'Connector placeholder' : '连接器预留')}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {accounts.map((account) => (
              <div key={account.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-white'}`}>
                <div>
                  <span className={`block text-sm font-medium ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{account.nickname || `Account ${account.id}`}</span>
                  <span className="block text-xs text-zinc-500">{account.sub_type} · {account.status}{account.status_message ? ` · ${account.status_message}` : ''}</span>
                </div>
                <span className="text-xs text-zinc-500">{isEnglish ? 'Managed in Settings' : '设置页管理'}</span>
              </div>
            ))}
            {!accounts.length && <div className="text-sm text-zinc-500">{isEnglish ? 'No Xiaohongshu account authorized.' : '尚未授权小红书账号。'}</div>}
          </div>
        </section>
      )}

      {(workspaceTab === 'library' || workspaceTab === 'tasks') && selectedNote && (
        <XhsNoteViewer note={selectedNote} isDark={isDark} isEnglish={isEnglish} onClose={() => setSelectedNote(null)} />
      )}
    </div>
  );
};

const XhsNoteTable = ({ notes, isDark, onOpen }) => (
  <div className="overflow-x-auto">
    <table className="w-full min-w-[840px] text-left text-sm">
      <thead className={`${isDark ? 'bg-zinc-950 text-zinc-500 border-white/10' : 'bg-zinc-50 text-zinc-500 border-zinc-200'} border-b text-xs uppercase tracking-wider`}>
        <tr>
          <th className="px-5 py-3 font-medium">Title</th>
          <th className="px-5 py-3 font-medium">Keyword</th>
          <th className="px-5 py-3 font-medium">Author</th>
          <th className="px-5 py-3 font-medium">Likes</th>
          <th className="px-5 py-3 font-medium">Comments</th>
          <th className="px-5 py-3 font-medium">Collects</th>
          <th className="px-5 py-3 font-medium text-right">Action</th>
        </tr>
      </thead>
      <tbody className={`divide-y ${isDark ? 'divide-white/10 text-zinc-300' : 'divide-zinc-100 text-zinc-800'}`}>
        {notes.map((note) => (
          <tr key={note.id || note.note_id} className={isDark ? 'hover:bg-white/10' : 'hover:bg-zinc-50'}>
            <td className="max-w-[260px] truncate px-5 py-3 font-medium">{note.title || note.note_id}</td>
            <td className="px-5 py-3">
              <div className="flex flex-wrap gap-1.5">
                {deriveKeywords(note).map((word) => (
                  <span key={word} className={`rounded-full border px-2 py-0.5 text-[11px] ${isDark ? 'border-white/10 bg-white/5 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-600'}`}>{word}</span>
                ))}
              </div>
            </td>
            <td className="px-5 py-3 text-zinc-500">{note.author_name || '-'}</td>
            <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-zinc-500">{note.likes || 0}</td>
            <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-zinc-500">{getXhsCommentCount(note)}</td>
            <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-zinc-500">{note.collects || 0}</td>
            <td className="px-5 py-3 text-right">
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => onOpen(note.id)}
                  className={`rounded-md border p-2 ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`}
                  title="查看"
                >
                  <Icon name="eye" className="h-4 w-4" />
                </button>
                {note.note_url && (
                  <a
                    href={note.note_url}
                    target="_blank"
                    rel="noreferrer"
                    className={`rounded-md border p-2 ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`}
                    title="原文"
                  >
                    <Icon name="external" className="h-4 w-4" />
                  </a>
                )}
              </div>
            </td>
          </tr>
        ))}
        {!notes.length && (
          <tr>
            <td colSpan={7} className="px-5 py-8 text-center text-sm text-zinc-500">暂无数据</td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
);

const XhsNoteCards = ({ notes, isDark, onOpen }) => (
  <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
    {notes.map((note) => (
      <article key={note.id || note.note_id} className={`overflow-hidden rounded-xl border ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-white shadow-sm'}`}>
        <div className={`aspect-[4/5] ${isDark ? 'bg-zinc-900' : 'bg-zinc-100'}`}>
          {note.cover_url ? (
            <img src={getXhsImageSrc(note.cover_url)} alt={note.title || note.note_id} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-zinc-500">无封面</div>
          )}
        </div>
        <div className="space-y-2 p-3">
          <h3 className={`line-clamp-2 min-h-10 text-sm font-semibold ${isDark ? 'text-zinc-100' : 'text-zinc-900'}`}>{note.title || note.note_id}</h3>
          <p className="truncate text-xs text-zinc-500">{note.author_name || '-'}</p>
          <div className="flex flex-wrap gap-1.5">
            {deriveKeywords(note).map((word) => (
              <span key={word} className={`rounded-full border px-2 py-0.5 text-[11px] ${isDark ? 'border-white/10 bg-white/5 text-zinc-300' : 'border-zinc-200 bg-zinc-50 text-zinc-600'}`}>{word}</span>
            ))}
          </div>
          <div className="flex items-center gap-3 text-xs text-zinc-500">
            <span>{note.likes || 0} 赞</span>
            <span>{note.collects || 0} 藏</span>
            <span>{getXhsCommentCount(note)} 评</span>
          </div>
          <div className="flex gap-2">
            <button onClick={() => onOpen(note.id)} className={`rounded-md border p-2 ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`} title="查看"><Icon name="eye" className="h-4 w-4" /></button>
            {note.note_url && <a href={note.note_url} target="_blank" rel="noreferrer" className={`rounded-md border p-2 ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`} title="原文"><Icon name="external" className="h-4 w-4" /></a>}
          </div>
        </div>
      </article>
    ))}
    {!notes.length && <div className="col-span-full py-10 text-center text-sm text-zinc-500">暂无数据</div>}
  </div>
);

function pickRoutedAccount(accounts, preferredId, safetySettings, skippedAccounts = new Set()) {
  const ordered = [
    ...accounts.filter((account) => String(account.id) === String(preferredId)),
    ...accounts.filter((account) => String(account.id) !== String(preferredId))
  ];
  const now = Date.now();
  for (const account of ordered) {
    if (!account || skippedAccounts.has(String(account.id))) continue;
    if (account.status && !['active', 'unknown'].includes(account.status)) continue;
    if (!safetySettings.enabled) return { account, usage: loadXhsSafetyUsage(String(account.id)), reason: '' };
    const usage = loadXhsSafetyUsage(String(account.id));
    const remaining = Number(safetySettings.dailyLimit || 200) - Number(usage.collected || 0);
    const waitMs = Number(safetySettings.minIntervalMinutes || 3) * 60 * 1000 - (now - Number(usage.lastRunAt || 0));
    if (remaining > 0 && (!usage.lastRunAt || waitMs <= 0)) return { account, usage, reason: '' };
  }
  return null;
}

function isRoutableXhsError(message) {
  const text = String(message || '').toLowerCase();
  return [
    '471',
    '访问频繁',
    '频繁',
    '风控',
    'rate',
    'too frequent',
    'cookie',
    'login',
    'expired',
    '未通过',
    '账号'
  ].some((pattern) => text.includes(pattern.toLowerCase()));
}

export const DashboardMode = ({ language = 'zh-CN', theme = 'light', onOpenSettings = () => {} }) => {
  const [activeTab, setActiveTab] = useState('perception');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [collectionSubtabsCollapsed, setCollectionSubtabsCollapsed] = useState(true);
  const [collectionSubtab, setCollectionSubtab] = useState('collect');
  const [librarySnapshot, setLibrarySnapshot] = useState({ noteIds: [], includeComments: true, filters: { query: '', category: 'all', sortBy: 'recent', keyword: '' } });
  const isEnglish = language.startsWith('en');
  const isDark = theme === 'dark';

  const menuItems = [
    { id: 'perception', label: isEnglish ? 'Collection & materials' : '采集和素材', icon: 'database' },
    { id: 'insight', label: isEnglish ? 'Insights' : '分析与选题', icon: 'trending' },
    { id: 'creation', label: isEnglish ? 'Creation' : '内容生成', icon: 'video' },
    { id: 'engage', label: isEnglish ? 'Engagement' : '监控与互动', icon: 'monitor' },
    { id: 'report', label: isEnglish ? 'Report' : '复盘报告', icon: 'report' },
  ];
  const collectionSubtabs = [
    { id: 'collect', label: isEnglish ? 'Collection' : '采集', icon: 'search' },
    { id: 'library', label: isEnglish ? 'Materials' : '素材库', icon: 'database' },
    { id: 'accounts', label: isEnglish ? 'Platform status' : '平台状态', icon: 'shield' },
  ];

  return (
    <div className={`dashboard-panel ${isDark ? 'dashboard-panel-dark' : ''} flex h-[calc(100vh-64px)] ${isDark ? 'bg-[#09090b] text-zinc-100' : 'bg-zinc-50/50 text-zinc-900'}`}>
      <div className={`${sidebarCollapsed ? 'w-16' : 'w-52 max-sm:w-16'} border-r flex flex-col shrink-0 shadow-[1px_0_10px_rgba(0,0,0,0.02)] z-10 transition-[width] duration-300 ease-out ${isDark ? 'bg-zinc-950 border-white/10' : 'bg-white border-zinc-200'}`}>
        <nav className="flex-1 overflow-hidden px-3 py-4 space-y-1">
          <div className={`flex items-start justify-between gap-2 mb-4 ${sidebarCollapsed ? 'justify-center' : ''}`}>
            {!sidebarCollapsed && (
              <div className="sidebar-label text-[10px] font-bold text-zinc-400 uppercase tracking-widest max-sm:hidden">{isEnglish ? 'Content Hub' : '内容中枢'}</div>
            )}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className={`shrink-0 rounded-lg p-1.5 transition-all duration-200 active:scale-95 ${isDark ? 'text-zinc-500 hover:bg-white/10 hover:text-zinc-100' : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900'}`}
              title={sidebarCollapsed ? (isEnglish ? 'Expand sidebar' : '展开侧栏') : (isEnglish ? 'Collapse sidebar' : '收起侧栏')}
            >
              <Icon name={sidebarCollapsed ? 'chevronRight' : 'chevronLeft'} className="w-4 h-4" />
            </button>
          </div>
          {menuItems.map(item => (
            <div key={item.id}>
              <button
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'perception' && !sidebarCollapsed) setCollectionSubtabsCollapsed((value) => !value);
                }}
                className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3 max-sm:justify-center max-sm:px-0'} py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  activeTab === item.id
                    ? isDark ? 'bg-white/10 text-zinc-100' : 'bg-zinc-100 text-zinc-900'
                    : isDark ? 'text-zinc-500 hover:bg-white/10 hover:text-zinc-100' : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
                }`}
                title={item.label}
              >
                <Icon name={item.icon} className="w-4 h-4" />
                {!sidebarCollapsed && <span className="sidebar-label max-sm:hidden flex-1 text-left">{item.label}</span>}
                {!sidebarCollapsed && item.id === 'perception' && activeTab === 'perception' && (
                  <Icon name="chevronDown" className={`w-3.5 h-3.5 transition-transform ${collectionSubtabsCollapsed ? '-rotate-90' : ''}`} />
                )}
              </button>
              {item.id === 'perception' && activeTab === 'perception' && !sidebarCollapsed && !collectionSubtabsCollapsed && (
                <div className={`${sidebarCollapsed ? 'mt-2 space-y-1' : 'ml-4 mt-2 space-y-1 border-l pl-2'} ${isDark ? 'border-white/10' : 'border-zinc-200'}`}>
                  {collectionSubtabs.map((subtab) => (
                    <button
                      key={subtab.id}
                      onClick={() => setCollectionSubtab(subtab.id)}
                      className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center px-0' : 'gap-2 px-2'} rounded-md py-2 text-xs font-medium transition-all ${
                        collectionSubtab === subtab.id
                          ? isDark ? 'bg-white text-zinc-950' : 'bg-zinc-900 text-white'
                          : isDark ? 'text-zinc-500 hover:bg-white/10 hover:text-zinc-100' : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
                      }`}
                      title={subtab.label}
                    >
                      <Icon name={subtab.icon} className="w-3.5 h-3.5" />
                      {!sidebarCollapsed && <span className="sidebar-label max-sm:hidden">{subtab.label}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </div>
      <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 lg:p-12">
        <div key={activeTab} className="tab-view max-w-6xl mx-auto h-full">
          {activeTab === 'perception' && <XhsCollectionTab isEnglish={isEnglish} isDark={isDark} onOpenSettings={onOpenSettings} collectionSubtab={collectionSubtab} onLibrarySnapshotChange={setLibrarySnapshot} />}
          {activeTab === 'insight' && <InsightTab isEnglish={isEnglish} isDark={isDark} onOpenSettings={onOpenSettings} librarySnapshot={librarySnapshot} />}
          {activeTab === 'creation' && <CreationTab />}
          {activeTab === 'engage' && <EngageTab isDark={isDark} />}
          {activeTab === 'report' && <ReportTab />}
        </div>
      </div>
    </div>
  );
};
