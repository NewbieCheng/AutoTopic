import fs from 'node:fs/promises';
import path from 'node:path';
import type { InsightKeywordResult, InsightRunCreateRequest, InsightRunResult, ModelConfig, XhsComment, XhsNote } from '../../shared/contracts';
import { InsightKeywordResultSchema, InsightRunResultSchema } from '../../shared/contracts';
import { httpError, nowIso, type XhsStore } from './store';

type InsightNote = XhsNote & { comments?: XhsComment[] };

export class InsightStore {
  private readonly rootDir: string;

  constructor(dataDir: string) {
    this.rootDir = path.join(dataDir, 'insights');
  }

  async saveRun(run: InsightRunResult): Promise<void> {
    const runDir = this.runDir(run.run_id);
    await fs.mkdir(runDir, { recursive: true });
    await fs.writeFile(path.join(runDir, 'run.json'), JSON.stringify(run, null, 2), 'utf8');
    await fs.writeFile(path.join(this.rootDir, 'latest-run.txt'), run.run_id, 'utf8');
  }

  async saveKeywordResult(runId: string, keyword: string, result: InsightKeywordResult): Promise<void> {
    const runDir = this.runDir(runId);
    await fs.mkdir(runDir, { recursive: true });
    const safeKeyword = keyword.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').slice(0, 48) || 'untagged';
    await fs.writeFile(path.join(runDir, `keyword-${safeKeyword}.json`), JSON.stringify(result, null, 2), 'utf8');
  }

  async loadRun(runId: string): Promise<InsightRunResult> {
    const raw = await fs.readFile(path.join(this.runDir(runId), 'run.json'), 'utf8');
    return InsightRunResultSchema.parse(JSON.parse(raw));
  }

  async loadLatestRun(): Promise<InsightRunResult | undefined> {
    try {
      const runId = (await fs.readFile(path.join(this.rootDir, 'latest-run.txt'), 'utf8')).trim();
      if (!runId) return undefined;
      return this.loadRun(runId);
    } catch {
      return undefined;
    }
  }

  private runDir(runId: string): string {
    return path.join(this.rootDir, runId);
  }
}

export class InsightService {
  private readonly tasks = new Map<string, Promise<void>>();

  constructor(private readonly store: XhsStore, private readonly insightStore: InsightStore) {}

  async createRun(payload: InsightRunCreateRequest): Promise<{ run_id: string }> {
    validateModelConfig(payload.model_config);
    const notes = this.store.getNotesByIds(payload.note_ids);
    if (!notes.length) throw httpError(400, '当前筛选结果没有可分析的数据。');
    const runId = `insight_${Date.now()}`;
    const run: InsightRunResult = {
      run_id: runId,
      status: 'queued',
      created_at: nowIso(),
      updated_at: nowIso(),
      filters_snapshot: payload.filters_snapshot,
      include_comments: payload.include_comments,
      model_config: {
        id: payload.model_config.id,
        name: payload.model_config.name,
        provider: payload.model_config.provider,
        baseUrl: payload.model_config.baseUrl,
        model: payload.model_config.model
      },
      total_notes: notes.length,
      total_keywords: 0,
      progress: { stage: 'queued', completed_keywords: 0, total_keywords: 0, message: '任务已创建。' },
      keyword_results: [],
      top_topics: [],
      global_findings: []
    };
    await this.insightStore.saveRun(run);
    const task = this.executeRun(runId, payload, notes).finally(() => this.tasks.delete(runId));
    this.tasks.set(runId, task);
    return { run_id: runId };
  }

  getRun(runId: string): Promise<InsightRunResult> {
    return this.insightStore.loadRun(runId);
  }

  getLatestRun(): Promise<InsightRunResult | undefined> {
    return this.insightStore.loadLatestRun();
  }

  private async executeRun(runId: string, payload: InsightRunCreateRequest, notes: InsightNote[]): Promise<void> {
    let run = await this.insightStore.loadRun(runId);
    try {
      const groups = buildKeywordGroups(notes, payload.include_comments, payload.model_config);
      run = { ...run, status: 'preparing', total_keywords: groups.length, progress: { stage: 'preparing', completed_keywords: 0, total_keywords: groups.length, message: '正在整理样本与评论摘要。' }, updated_at: nowIso() };
      await this.insightStore.saveRun(run);
      if (!groups.length) throw httpError(400, '当前筛选结果没有可用于选题分析的关键词分组。');

      const keywordResults: InsightKeywordResult[] = [];
      for (let index = 0; index < groups.length; index += 1) {
        const group = groups[index];
        run = { ...run, status: 'analyzing_keywords', progress: { stage: 'analyzing_keywords', completed_keywords: index, total_keywords: groups.length, message: `正在分析关键词：${group.keyword}` }, updated_at: nowIso(), keyword_results: keywordResults };
        await this.insightStore.saveRun(run);
        const result = await analyzeKeywordGroup(group, payload.model_config);
        const parsed = InsightKeywordResultSchema.parse(result);
        keywordResults.push(parsed);
        await this.insightStore.saveKeywordResult(runId, group.keyword, parsed);
      }

      run = { ...run, status: 'reducing_topics', keyword_results: keywordResults, progress: { stage: 'reducing_topics', completed_keywords: keywordResults.length, total_keywords: groups.length, message: '正在汇总关键词结果并排序选题。' }, updated_at: nowIso() };
      await this.insightStore.saveRun(run);

      const reduced = await reduceKeywordResults(keywordResults, payload.model_config);
      run = InsightRunResultSchema.parse({
        ...run,
        status: 'completed',
        updated_at: nowIso(),
        progress: { stage: 'completed', completed_keywords: keywordResults.length, total_keywords: groups.length, message: '分析完成。' },
        top_topics: reduced.top_topics || [],
        global_findings: reduced.global_findings || []
      });
      await this.insightStore.saveRun(run);
    } catch (error) {
      const message = error instanceof Error ? error.message : '洞察任务执行失败。';
      const failed = InsightRunResultSchema.parse({
        ...run,
        status: 'failed',
        updated_at: nowIso(),
        progress: { ...run.progress, stage: 'failed', message },
        error: message
      });
      await this.insightStore.saveRun(failed);
    }
  }
}

function buildKeywordGroups(notes: InsightNote[], includeComments: boolean, config?: ModelConfig) {
  const grouped = new Map<string, ReturnType<typeof summarizeNote>[]>();
  const limits = getModelContextLimits(config);
  for (const note of notes) {
    const keyword = String(note.keyword || '').trim() || '未标记关键词';
    const current = grouped.get(keyword) || [];
    current.push(summarizeNote(note, includeComments, limits));
    grouped.set(keyword, current);
  }
  return [...grouped.entries()].map(([keyword, items]) => ({ keyword, items }));
}

function summarizeNote(note: InsightNote, includeComments: boolean, limits: ReturnType<typeof getModelContextLimits>) {
  const comments = Array.isArray(note.comments) ? note.comments : [];
  const commentSamples = includeComments ? pickCommentSamples(comments, limits.commentLimit).map((comment) => ({
    user_name: comment.user_name || '',
    like_count: Number(comment.like_count || 0),
    content: clipText(comment.content || '', limits.commentExcerpt)
  })) : [];
  return {
    note_id: String(note.note_id || ''),
    title: clipText(note.title || '', limits.titleSize),
    content_excerpt: clipText(note.content || '', limits.contentExcerpt),
    author_name: note.author_name || '',
    platform: note.platform || 'xhs',
    note_url: note.note_url || '',
    likes: Number(note.likes || 0),
    comments: Number(note.comments || 0),
    collects: Number(note.collects || 0),
    shares: Number(note.shares || 0),
    comment_samples: commentSamples,
    comment_count: comments.length
  };
}

function pickCommentSamples(comments: XhsComment[], limit: number): XhsComment[] {
  const sorted = [...comments].sort((a, b) => Number(b.like_count || 0) - Number(a.like_count || 0));
  const priority = sorted.filter((comment) => /[?？]|怎么|为什么|求|焦虑|真假|是否|可以/i.test(String(comment.content || '')));
  const merged = [...priority, ...sorted];
  const seen = new Set<string>();
  return merged.filter((comment) => {
    const key = String(comment.comment_id || comment.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, limit);
}

async function analyzeKeywordGroup(group: { keyword: string; items: ReturnType<typeof summarizeNote>[] }, config: ModelConfig): Promise<InsightKeywordResult> {
  const limits = getModelContextLimits(config);
  const avgLikes = average(group.items.map((item) => item.likes));
  const avgComments = average(group.items.map((item) => item.comments));
  const avgCollects = average(group.items.map((item) => item.collects));
  const payload = {
    keyword: group.keyword,
    note_count: group.items.length,
    comment_count: group.items.reduce((sum, item) => sum + Number(item.comment_count || 0), 0),
    avg_likes: avgLikes,
    avg_comments: avgComments,
    avg_collects: avgCollects,
    representative_notes: [...group.items].sort((a, b) => (b.likes + b.comments + b.collects) - (a.likes + a.comments + a.collects)).slice(0, limits.noteLimit),
    context_profile: limits.profile
  };
  const prompt = [
    '你是中文内容策略分析师。请只返回 JSON，不要输出 markdown，不要解释。',
    '目标：基于给定关键词下的内容样本、互动数据和评论样本，提炼用户痛点、强信号表达、评论信号，并生成 3-5 个选题候选。',
    '返回字段必须严格包含：keyword,note_count,comment_count,avg_likes,avg_comments,avg_collects,audience_pains,high_signal_patterns,comment_signals,topic_candidates。',
    'topic_candidates 中每项必须包含：title,angle,why_now,target_audience,evidence_summary,score,risk_note。',
    'score 使用 0-100 的数字。',
    JSON.stringify(payload)
  ].join('\n');
  const result = await callOpenAICompatibleJson(config, prompt);
  return {
    keyword: String(result.keyword || group.keyword),
    note_count: Number(result.note_count || payload.note_count),
    comment_count: Number(result.comment_count || payload.comment_count),
    avg_likes: Number(result.avg_likes || payload.avg_likes),
    avg_comments: Number(result.avg_comments || payload.avg_comments),
    avg_collects: Number(result.avg_collects || payload.avg_collects),
    audience_pains: toStringArray(result.audience_pains),
    high_signal_patterns: toStringArray(result.high_signal_patterns),
    comment_signals: toStringArray(result.comment_signals),
    topic_candidates: Array.isArray(result.topic_candidates) ? result.topic_candidates.map(normalizeTopicCandidate).slice(0, 5) : []
  };
}

async function reduceKeywordResults(keywordResults: InsightKeywordResult[], config: ModelConfig): Promise<{ top_topics: any[]; global_findings: string[] }> {
  const prompt = [
    '你是中文内容策略总编。请只返回 JSON，不要输出 markdown，不要解释。',
    '请基于多个关键词的中间分析结果，输出最终排序后的 top_topics 和 global_findings。',
    'top_topics 中每项必须包含：title,angle,why_now,target_audience,evidence_summary,score,risk_note。',
    'global_findings 为 3-6 条字符串。',
    JSON.stringify({ keyword_results: keywordResults })
  ].join('\n');
  const result = await callOpenAICompatibleJson(config, prompt);
  return {
    top_topics: Array.isArray(result.top_topics) ? result.top_topics.map(normalizeTopicCandidate).slice(0, 6) : [],
    global_findings: toStringArray(result.global_findings).slice(0, 6)
  };
}

async function callOpenAICompatibleJson(config: ModelConfig, prompt: string): Promise<any> {
  const url = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const limits = getModelContextLimits(config);
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${config.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.3,
      max_tokens: limits.maxOutputTokens,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: '你必须返回合法 JSON。' },
        { role: 'user', content: prompt }
      ]
    })
  });
  const text = await response.text();
  let payload: any = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    throw httpError(502, '模型服务返回了不可解析的响应。');
  }
  if (!response.ok) throw httpError(response.status, payload?.error?.message || payload?.detail || '模型请求失败。');
  const content = extractMessageContent(payload);
  try {
    return JSON.parse(content);
  } catch {
    return repairJson(config, content);
  }
}

async function repairJson(config: ModelConfig, brokenContent: string): Promise<any> {
  const url = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const limits = getModelContextLimits(config);
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${config.apiKey.trim()}`
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0,
      max_tokens: Math.min(4096, limits.maxOutputTokens),
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: '请把用户提供的文本修复为合法 JSON，只返回 JSON。' },
        { role: 'user', content: brokenContent }
      ]
    })
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;
  if (!response.ok) throw httpError(response.status, payload?.error?.message || '模型返回非 JSON，且修复失败。');
  const content = extractMessageContent(payload);
  try {
    return JSON.parse(content);
  } catch {
    throw httpError(502, '模型返回非 JSON，且修复失败。');
  }
}

function extractMessageContent(payload: any): string {
  const raw = payload?.choices?.[0]?.message?.content;
  if (Array.isArray(raw)) return raw.map((item) => item?.text || '').join('\n');
  return String(raw || '').trim();
}

function normalizeTopicCandidate(item: any) {
  return {
    title: String(item?.title || ''),
    angle: String(item?.angle || ''),
    why_now: String(item?.why_now || ''),
    target_audience: String(item?.target_audience || ''),
    evidence_summary: String(item?.evidence_summary || ''),
    score: Number(item?.score || 0),
    risk_note: String(item?.risk_note || '')
  };
}

function toStringArray(input: unknown): string[] {
  return Array.isArray(input) ? input.map((item) => String(item || '').trim()).filter(Boolean) : [];
}

function clipText(value: string, size: number): string {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text.length > size ? `${text.slice(0, size)}...` : text;
}

function average(values: number[]): number {
  if (!values.length) return 0;
  return Number((values.reduce((sum, value) => sum + Number(value || 0), 0) / values.length).toFixed(2));
}

function getModelContextLimits(config?: ModelConfig) {
  const modelName = String(config?.model || '').toLowerCase();
  if (modelName.includes('deepseek-v4')) {
    return {
      profile: '1M',
      noteLimit: 40,
      commentLimit: 30,
      titleSize: 160,
      contentExcerpt: 1200,
      commentExcerpt: 260,
      maxOutputTokens: 8192
    };
  }
  return {
    profile: 'standard',
    noteLimit: 12,
    commentLimit: 12,
    titleSize: 96,
    contentExcerpt: 360,
    commentExcerpt: 180,
    maxOutputTokens: 4096
  };
}

function validateModelConfig(config: ModelConfig): void {
  if (!config) throw httpError(400, '未配置默认模型。');
  if (config.provider !== 'custom_openai') throw httpError(400, '当前默认模型不是 OpenAI 兼容配置。');
  if (!config.baseUrl.trim()) throw httpError(400, '默认模型缺少 Base URL。');
  if (!config.apiKey.trim()) throw httpError(400, '默认模型缺少 API Key。');
  if (!config.model.trim()) throw httpError(400, '默认模型缺少 Model ID。');
}
