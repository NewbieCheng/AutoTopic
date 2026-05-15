import type {
  AgentRunRequest,
  AgentRunResult,
  ContentCreateRequest,
  ExportArtifact,
  ExportRequest,
  PipelineStep,
  PipelineStepStatus
} from '../shared/contracts';
import { CollectorRegistry } from './collectors';
import { LocalExportAdapter } from './exporters';
import { MockImageModelProvider, MockTextModelProvider, type ImageModelProvider, type TextModelProvider } from './ai';
import { LocalFileStorageAdapter, type StorageAdapter } from './storage';

const PIPELINE: Array<Pick<PipelineStep, 'id' | 'label'>> = [
  { id: 'collect', label: '采集和素材' },
  { id: 'store', label: '自动存储' },
  { id: 'analyze', label: '分析与选题' },
  { id: 'select', label: '编号选择' },
  { id: 'create', label: '内容生成' },
  { id: 'export', label: '导出扩展' }
];

export interface AutopicAgentDeps {
  collectors?: CollectorRegistry;
  storage?: StorageAdapter;
  textModel?: TextModelProvider;
  imageModel?: ImageModelProvider;
}

export class AutopicAgent {
  private readonly collectors: CollectorRegistry;
  private readonly storage: StorageAdapter;
  private readonly textModel: TextModelProvider;
  private readonly imageModel: ImageModelProvider;

  constructor(deps: AutopicAgentDeps = {}) {
    this.collectors = deps.collectors ?? new CollectorRegistry();
    this.storage = deps.storage ?? new LocalFileStorageAdapter();
    this.textModel = deps.textModel ?? new MockTextModelProvider();
    this.imageModel = deps.imageModel ?? new MockImageModelProvider();
  }

  async run(request: AgentRunRequest): Promise<AgentRunResult> {
    return this.research(request);
  }

  async research(request: AgentRunRequest): Promise<AgentRunResult> {
    const runId = `run_${Date.now()}`;
    const steps = createSteps();
    setStep(steps, 'collect', 'running', '开始采集公开源、URL 或占位社媒源。');
    const collectedItems = await this.collectors.collect(request);
    setStep(steps, 'collect', 'completed', `采集到 ${collectedItems.length} 条候选内容。`);

    setStep(steps, 'store', 'running', '准备写入本地运行目录。');
    setStep(steps, 'store', 'completed', '采集内容将在本次运行结果中持久化。');

    setStep(steps, 'analyze', 'running', '调用文本模型生成选题候选。');
    const topics = await this.textModel.generateTopics({
      prompt: request.prompt,
      businessProfile: request.businessProfile,
      items: collectedItems
    });
    setStep(steps, 'analyze', 'completed', `生成 ${topics.length} 个选题候选。`);
    setStep(steps, 'select', 'pending', '等待用户输入选题编号，例如 1、2、3。');

    const result: AgentRunResult = {
      id: runId,
      runId,
      mode: request.mode,
      prompt: request.prompt,
      steps,
      collectedItems,
      topics,
      drafts: [],
      artifacts: [],
      brief: `已基于「${request.prompt}」生成 ${topics.length} 个选题候选。下一步可通过 autopic create --topic 1 生成内容。`,
      createdAt: new Date().toISOString()
    };

    await this.storage.saveRun(result);
    return result;
  }

  async create(request: ContentCreateRequest): Promise<AgentRunResult> {
    const run = request.runId ? await this.storage.loadRun(request.runId) : await this.requireLatestRun();
    const selectedTopic = run.topics[request.topic - 1];
    if (!selectedTopic) {
      throw new Error(`Topic ${request.topic} does not exist in run ${run.runId}.`);
    }

    const steps = run.steps.map((step) => ({ ...step }));
    setStep(steps, 'select', 'completed', `已选择选题 ${request.topic}：${selectedTopic.title}`);
    setStep(steps, 'create', 'running', `正在生成 ${request.format === 'image-post' ? '图文内容' : '短视频脚本'}。`);

    const draft = await this.textModel.generateDraft({ request, topic: selectedTopic });
    if (request.format === 'image-post') {
      draft.imagePrompt = await this.imageModel.generateImagePrompt({ topic: selectedTopic, business: request.business });
    }
    setStep(steps, 'create', 'completed', '内容草稿已生成并写入本地运行结果。');

    const updated: AgentRunResult = {
      ...run,
      steps,
      selectedTopic,
      drafts: [...run.drafts, draft],
      brief: `已选择「${selectedTopic.title}」，并生成 ${request.format === 'image-post' ? '图文内容' : '短视频脚本'}。`
    };
    await this.storage.saveRun(updated);
    return updated;
  }

  async export(request: ExportRequest): Promise<ExportArtifact> {
    const run = request.runId ? await this.storage.loadRun(request.runId) : await this.requireLatestRun();
    const adapter = new LocalExportAdapter(this.storage);
    if (!adapter.canExport(request)) {
      throw new Error('Only local export is implemented in phase 1; Feishu is reserved as an adapter.');
    }
    return adapter.export(run, request);
  }

  private async requireLatestRun(): Promise<AgentRunResult> {
    const run = await this.storage.loadLatestRun();
    if (!run) {
      throw new Error('No previous Autopic run found. Run autopic research first or pass --run-id.');
    }
    return run;
  }
}

function createSteps(): PipelineStep[] {
  return PIPELINE.map((step) => ({ ...step, status: 'pending' as PipelineStepStatus }));
}

function setStep(steps: PipelineStep[], id: string, status: PipelineStepStatus, message: string): void {
  const step = steps.find((candidate) => candidate.id === id);
  if (!step) return;
  step.status = status;
  step.message = message;
}

export const autopicAgent = new AutopicAgent();
