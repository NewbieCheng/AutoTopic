import { z } from 'zod';

export const DataSourceSchema = z.object({
  type: z.enum(['xiaohongshu', 'douyin', 'bilibili', 'weibo', 'zhihu', 'hotlist', 'url']),
  label: z.string(),
  url: z.string().url().optional()
});

export const AgentRunRequestSchema = z.object({
  prompt: z.string().min(1),
  sources: z.array(DataSourceSchema).default([]),
  mode: z.enum(['topic-research', 'content-plan', 'publish-review']).default('topic-research'),
  output: z.enum(['summary', 'json']).default('json'),
  businessProfile: z.string().optional(),
  storageTarget: z.enum(['local', 'feishu']).default('local')
});

export const ContentCreateRequestSchema = z.object({
  runId: z.string().optional(),
  topic: z.coerce.number().int().min(1),
  business: z.string().min(1),
  format: z.enum(['short-video', 'image-post']).default('short-video')
});

export const ExportRequestSchema = z.object({
  runId: z.string().optional(),
  format: z.enum(['json', 'markdown']).default('json'),
  target: z.enum(['local', 'feishu']).default('local')
});

export type DataSource = z.infer<typeof DataSourceSchema>;
export type AgentRunRequest = z.infer<typeof AgentRunRequestSchema>;
export type ContentCreateRequest = z.infer<typeof ContentCreateRequestSchema>;
export type ExportRequest = z.infer<typeof ExportRequestSchema>;

export type PipelineStepStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface PipelineStep {
  id: string;
  label: string;
  status: PipelineStepStatus;
  message?: string;
}

export interface TopicCandidate {
  id?: number;
  title: string;
  angle: string;
  audience: string;
  confidence: number;
}

export interface CollectedItem {
  id: string;
  source: DataSource;
  title: string;
  url?: string;
  content: string;
  collectedAt: string;
}

export interface ContentDraft {
  id: string;
  topicNumber: number;
  format: ContentCreateRequest['format'];
  title: string;
  body: string;
  imagePrompt?: string;
  createdAt: string;
}

export interface ExportArtifact {
  id: string;
  format: ExportRequest['format'];
  path?: string;
  contentType: string;
  createdAt: string;
}

export interface AgentRunResult {
  id: string;
  runId: string;
  mode: AgentRunRequest['mode'];
  prompt: string;
  steps: PipelineStep[];
  collectedItems: CollectedItem[];
  topics: TopicCandidate[];
  selectedTopic?: TopicCandidate;
  drafts: ContentDraft[];
  artifacts: ExportArtifact[];
  brief: string;
  createdAt: string;
}

export const XhsImportCookieRequestSchema = z.object({
  platform: z.literal('xhs').default('xhs'),
  sub_type: z.enum(['pc', 'creator']).default('pc'),
  cookie_string: z.string().min(3)
});

export const XhsCrawlSearchRequestSchema = z.object({
  account_id: z.number().int().positive().optional(),
  keyword: z.string().min(1),
  pages: z.number().int().min(1).max(20).default(1),
  max_notes: z.number().int().min(1).max(200).default(20),
  fetch_comments: z.boolean().default(false),
  save_to_library: z.boolean().default(true)
});

export const XhsCrawlUrlsRequestSchema = z.object({
  account_id: z.number().int().positive().optional(),
  urls: z.array(z.string().min(1)).min(1).max(50),
  fetch_comments: z.boolean().default(false),
  save_to_library: z.boolean().default(true)
});

export const XhsQrLoginCheckRequestSchema = z.object({
  qr_id: z.string().min(1),
  code: z.string().min(1),
  cookies: z.record(z.string()).default({})
});

export const XhsPhoneCodeRequestSchema = z.object({
  phone: z.string().min(3),
  zone: z.string().default('86'),
  cookies: z.record(z.string()).optional()
});

export const XhsPhoneLoginRequestSchema = XhsPhoneCodeRequestSchema.extend({
  code: z.string().min(1)
});

export const XhsCrawlUserNotesRequestSchema = z.object({
  account_id: z.number().int().positive().optional(),
  user_url: z.string().url(),
  max_notes: z.number().int().min(1).max(500).optional(),
  save_to_library: z.boolean().default(true)
});

export const XhsCrawlHomefeedRequestSchema = z.object({
  account_id: z.number().int().positive().optional(),
  category: z.string().optional(),
  save_to_library: z.boolean().default(true)
});

export const XhsSearchUsersRequestSchema = z.object({
  account_id: z.number().int().positive().optional(),
  keyword: z.string().min(1),
  page: z.number().int().min(1).default(1)
});

export type XhsImportCookieRequest = z.infer<typeof XhsImportCookieRequestSchema>;
export type XhsCrawlSearchRequest = z.infer<typeof XhsCrawlSearchRequestSchema>;
export type XhsCrawlUrlsRequest = z.infer<typeof XhsCrawlUrlsRequestSchema>;
export type XhsQrLoginCheckRequest = z.infer<typeof XhsQrLoginCheckRequestSchema>;
export type XhsPhoneCodeRequest = z.infer<typeof XhsPhoneCodeRequestSchema>;
export type XhsPhoneLoginRequest = z.infer<typeof XhsPhoneLoginRequestSchema>;
export type XhsCrawlUserNotesRequest = z.infer<typeof XhsCrawlUserNotesRequestSchema>;
export type XhsCrawlHomefeedRequest = z.infer<typeof XhsCrawlHomefeedRequestSchema>;
export type XhsSearchUsersRequest = z.infer<typeof XhsSearchUsersRequestSchema>;

export interface XhsAccount {
  id: number;
  platform: 'xhs';
  sub_type: 'pc' | 'creator';
  external_user_id?: string;
  nickname: string;
  avatar_url: string;
  status: 'active' | 'expired' | 'unknown' | string;
  status_message: string;
  created_at: string;
  updated_at: string;
}

export interface XhsNote {
  id: number;
  account_id: number;
  platform: 'xhs';
  note_id: string;
  note_url: string;
  title: string;
  content: string;
  author_name: string;
  keyword?: string;
  likes?: number;
  collects?: number;
  comments?: number;
  shares?: number;
  cover_url?: string;
  image_urls?: string[];
  created_at: string;
  updated_at: string;
}

export interface XhsComment {
  id: number;
  note_id: number;
  comment_id: string;
  user_name: string;
  user_id?: string;
  content: string;
  like_count: number;
  parent_comment_id?: string;
  created_at_remote?: string;
}

export interface XhsTag {
  id: number;
  name: string;
  color: string;
}

export interface XhsPaginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export const ModelConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  provider: z.enum(['custom_openai', 'custom_anthropic']),
  baseUrl: z.string().default(''),
  apiKey: z.string().default(''),
  model: z.string().default('')
});

export const ModelSettingsSchema = z.object({
  configs: z.array(ModelConfigSchema).default([]),
  activeId: z.string().default(''),
  smartRouting: z.boolean().default(true)
});

export const InsightRunCreateRequestSchema = z.object({
  note_ids: z.array(z.number().int().positive()).min(1),
  include_comments: z.boolean().default(true),
  filters_snapshot: z.object({
    query: z.string().default(''),
    category: z.string().default('all'),
    sortBy: z.string().default('recent'),
    keyword: z.string().default('')
  }),
  model_config: ModelConfigSchema
});

export const InsightTopicCandidateSchema = z.object({
  title: z.string(),
  angle: z.string(),
  why_now: z.string(),
  target_audience: z.string(),
  evidence_summary: z.string(),
  score: z.number(),
  risk_note: z.string()
});

export const InsightKeywordResultSchema = z.object({
  keyword: z.string(),
  note_count: z.number().int().nonnegative(),
  comment_count: z.number().int().nonnegative(),
  avg_likes: z.number().nonnegative(),
  avg_comments: z.number().nonnegative(),
  avg_collects: z.number().nonnegative(),
  audience_pains: z.array(z.string()).default([]),
  high_signal_patterns: z.array(z.string()).default([]),
  comment_signals: z.array(z.string()).default([]),
  topic_candidates: z.array(InsightTopicCandidateSchema).default([])
});

export const InsightRunResultSchema = z.object({
  run_id: z.string(),
  status: z.enum(['queued', 'preparing', 'analyzing_keywords', 'reducing_topics', 'completed', 'failed']),
  created_at: z.string(),
  updated_at: z.string(),
  filters_snapshot: InsightRunCreateRequestSchema.shape.filters_snapshot,
  include_comments: z.boolean(),
  model_config: ModelConfigSchema.pick({ id: true, name: true, provider: true, baseUrl: true, model: true }),
  total_notes: z.number().int().nonnegative().default(0),
  total_keywords: z.number().int().nonnegative().default(0),
  progress: z.object({
    stage: z.string(),
    completed_keywords: z.number().int().nonnegative().default(0),
    total_keywords: z.number().int().nonnegative().default(0),
    message: z.string().default('')
  }),
  keyword_results: z.array(InsightKeywordResultSchema).default([]),
  top_topics: z.array(InsightTopicCandidateSchema).default([]),
  global_findings: z.array(z.string()).default([]),
  error: z.string().optional()
});

export type ModelConfig = z.infer<typeof ModelConfigSchema>;
export type ModelSettings = z.infer<typeof ModelSettingsSchema>;
export type InsightRunCreateRequest = z.infer<typeof InsightRunCreateRequestSchema>;
export type InsightTopicCandidate = z.infer<typeof InsightTopicCandidateSchema>;
export type InsightKeywordResult = z.infer<typeof InsightKeywordResultSchema>;
export type InsightRunResult = z.infer<typeof InsightRunResultSchema>;
