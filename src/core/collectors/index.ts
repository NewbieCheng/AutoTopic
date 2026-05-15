import type { AgentRunRequest, CollectedItem, DataSource } from '../../shared/contracts';
import { XhsClient } from '../xhsClient';

export interface Collector {
  readonly id: string;
  readonly label: string;
  canCollect(source: DataSource): boolean;
  collect(source: DataSource, request: AgentRunRequest): Promise<CollectedItem[]>;
}

export class MockPublicCollector implements Collector {
  readonly id = 'mock-public';
  readonly label = '合规公开源占位采集器';

  canCollect(source: DataSource): boolean {
    return ['hotlist', 'url', 'zhihu', 'weibo', 'bilibili'].includes(source.type);
  }

  async collect(source: DataSource, request: AgentRunRequest): Promise<CollectedItem[]> {
    const sourceLabel = source.label || source.type;
    return [
      {
        id: `${source.type}_${Date.now()}_1`,
        source,
        title: `${sourceLabel} 中关于「${request.prompt}」的高频问题`,
        url: source.url,
        content: `围绕「${request.prompt}」，用户正在讨论痛点、误区、成本和可执行方法。这里是公开源 mock 数据，后续替换为 RSS/API/网页解析结果。`,
        collectedAt: new Date().toISOString()
      }
    ];
  }
}

export class DouyinPlaceholderCollector implements Collector {
  readonly id = 'placeholder-douyin';
  readonly label = '抖音合规接入占位采集器';

  canCollect(source: DataSource): boolean {
    return source.type === 'douyin';
  }

  async collect(source: DataSource, request: AgentRunRequest): Promise<CollectedItem[]> {
    return [
      {
        id: `${source.type}_${Date.now()}_placeholder`,
        source,
        title: `${source.label} 合规接入占位：${request.prompt}`,
        url: source.url,
        content: '第一阶段不绕过登录、授权或平台风控；此处只保留官方授权、手动导入或链接解析的扩展点。',
        collectedAt: new Date().toISOString()
      }
    ];
  }
}

export class XhsCollector implements Collector {
  readonly id = 'xhs';
  readonly label = '小红书本地 API 采集器';
  private readonly client = new XhsClient();

  canCollect(source: DataSource): boolean {
    return source.type === 'xiaohongshu';
  }

  async collect(source: DataSource, request: AgentRunRequest): Promise<CollectedItem[]> {
    const payload = source.url
      ? await this.client.crawlUrls({ urls: [source.url], fetch_comments: true, save_to_library: true })
      : await this.client.crawlSearch({ keyword: request.prompt, pages: 1, max_notes: 10, fetch_comments: true, save_to_library: true });
    const data = payload as { saved_items?: Array<Record<string, unknown>>; items?: Array<Record<string, unknown>> };
    const items = data.saved_items?.length ? data.saved_items : data.items || [];
    return items.map((item, index) => ({
      id: String(item.id || item.note_id || `xhs_${Date.now()}_${index}`),
      source,
      title: String(item.title || `小红书采集结果 ${index + 1}`),
      url: typeof item.note_url === 'string' ? item.note_url : source.url,
      content: [
        item.content,
        item.author_name ? `作者：${item.author_name}` : '',
        item.likes !== undefined ? `互动：${item.likes} 赞 / ${item.comments || 0} 评论 / ${item.collects || 0} 收藏` : ''
      ].filter(Boolean).join('\n'),
      collectedAt: new Date().toISOString()
    }));
  }
}

export class CollectorRegistry {
  constructor(private readonly collectors: Collector[] = [new MockPublicCollector(), new DouyinPlaceholderCollector(), new XhsCollector()]) {}

  async collect(request: AgentRunRequest): Promise<CollectedItem[]> {
    const sources = request.sources.length > 0 ? request.sources : [{ type: 'hotlist' as const, label: '默认公开趋势源' }];
    const batches = await Promise.all(
      sources.map((source) => {
        const collector = this.collectors.find((candidate) => candidate.canCollect(source));
        if (!collector) return Promise.resolve([]);
        return collector.collect(source, request);
      })
    );
    return batches.flat();
  }
}
