import type { CollectedItem, ContentCreateRequest, ContentDraft, TopicCandidate } from '../../shared/contracts';

export interface TextModelProvider {
  readonly id: string;
  generateTopics(input: { prompt: string; businessProfile?: string; items: CollectedItem[] }): Promise<TopicCandidate[]>;
  generateDraft(input: { request: ContentCreateRequest; topic: TopicCandidate }): Promise<ContentDraft>;
}

export interface ImageModelProvider {
  readonly id: string;
  generateImagePrompt(input: { topic: TopicCandidate; business: string }): Promise<string>;
}

export class MockTextModelProvider implements TextModelProvider {
  readonly id = 'mock-text';

  async generateTopics(input: { prompt: string; businessProfile?: string; items: CollectedItem[] }): Promise<TopicCandidate[]> {
    const sources = input.items.map((item) => item.source.label).join('、') || '默认公开趋势源';
    const business = input.businessProfile ? `，结合业务「${input.businessProfile}」` : '';
    return [
      {
        id: 1,
        title: `${input.prompt}：3 个正在升温的切入点`,
        angle: `从 ${sources} 中提炼用户情绪、反复出现的问题和可争议观点${business}。`,
        audience: '需要快速判断内容方向的运营、创作者和增长团队',
        confidence: 0.82
      },
      {
        id: 2,
        title: `把「${input.prompt}」做成可转化内容的脚本框架`,
        angle: '先用真实痛点开场，再给可执行步骤，最后接软性转化。',
        audience: '正在做短视频、图文和直播预热的内容团队',
        confidence: 0.76
      },
      {
        id: 3,
        title: `${input.prompt} 的反常识观点清单`,
        angle: '寻找主流叙事之外的反差观点，用评论区问题验证选题强度。',
        audience: '想做差异化表达的个人 IP 和品牌号',
        confidence: 0.71
      }
    ];
  }

  async generateDraft(input: { request: ContentCreateRequest; topic: TopicCandidate }): Promise<ContentDraft> {
    const isImagePost = input.request.format === 'image-post';
    return {
      id: `draft_${Date.now()}`,
      topicNumber: input.request.topic,
      format: input.request.format,
      title: input.topic.title,
      body: isImagePost
        ? `图文标题：${input.topic.title}\n\n封面钩子：一个反常识结论。\n\n正文结构：痛点场景 -> 关键洞察 -> 3 个步骤 -> 业务转化提示。\n\n业务结合：${input.request.business}`
        : `短视频脚本：${input.topic.title}\n\n0-3s：用痛点问题开场。\n3-20s：解释为什么这个问题正在变热。\n20-45s：给出 3 个可执行建议。\n45-60s：结合业务「${input.request.business}」给出行动引导。`,
      imagePrompt: isImagePost ? `为「${input.topic.title}」生成一张干净、专业、适合中文图文平台封面的视觉图。` : undefined,
      createdAt: new Date().toISOString()
    };
  }
}

export class MockImageModelProvider implements ImageModelProvider {
  readonly id = 'mock-image';

  async generateImagePrompt(input: { topic: TopicCandidate; business: string }): Promise<string> {
    return `主题：${input.topic.title}；业务：${input.business}；风格：清晰、可信、适合图文内容封面。`;
  }
}
