import type { AgentRunResult, ExportArtifact, ExportRequest } from '../../shared/contracts';
import type { StorageAdapter } from '../storage';

export interface ExportAdapter {
  readonly id: string;
  canExport(request: ExportRequest): boolean;
  export(result: AgentRunResult, request: ExportRequest): Promise<ExportArtifact>;
}

export class LocalExportAdapter implements ExportAdapter {
  readonly id = 'local';

  constructor(private readonly storage: StorageAdapter) {}

  canExport(request: ExportRequest): boolean {
    return request.target === 'local';
  }

  async export(result: AgentRunResult, request: ExportRequest): Promise<ExportArtifact> {
    const artifact: ExportArtifact = {
      id: `export_${Date.now()}`,
      format: request.format,
      contentType: request.format === 'markdown' ? 'text/markdown' : 'application/json',
      createdAt: new Date().toISOString()
    };
    const content = request.format === 'markdown' ? toMarkdown(result) : JSON.stringify(result, null, 2);
    return this.storage.saveArtifact(result.runId, artifact, content);
  }
}

export class FeishuBitableExportAdapter implements ExportAdapter {
  readonly id = 'feishu-bitable-placeholder';

  canExport(request: ExportRequest): boolean {
    return request.target === 'feishu';
  }

  async export(): Promise<ExportArtifact> {
    throw new Error('Feishu Bitable export is reserved for a later phase.');
  }
}

function toMarkdown(result: AgentRunResult): string {
  const topics = result.topics
    .map((topic, index) => `${index + 1}. ${topic.title}\n   - 角度：${topic.angle}\n   - 人群：${topic.audience}`)
    .join('\n');
  const drafts = result.drafts.map((draft) => `## ${draft.title}\n\n${draft.body}`).join('\n\n');
  return `# Autopic Run ${result.runId}\n\n${result.brief}\n\n## Topics\n\n${topics}\n\n## Drafts\n\n${drafts || '暂无草稿'}\n`;
}
