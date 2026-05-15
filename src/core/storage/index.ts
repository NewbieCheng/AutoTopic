import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AgentRunResult, ContentDraft, ExportArtifact } from '../../shared/contracts';

export interface StorageAdapter {
  readonly rootDir: string;
  saveRun(result: AgentRunResult): Promise<void>;
  loadRun(runId: string): Promise<AgentRunResult>;
  loadLatestRun(): Promise<AgentRunResult | undefined>;
  saveDraft(runId: string, draft: ContentDraft): Promise<void>;
  saveArtifact(runId: string, artifact: ExportArtifact, content: string): Promise<ExportArtifact>;
}

export function resolveAutopicHome(appUserDataDir?: string): string {
  if (process.env.AUTOPIC_HOME) return process.env.AUTOPIC_HOME;
  if (appUserDataDir) return path.join(appUserDataDir, 'autopic-data');
  return path.join(os.homedir(), '.autopic');
}

export class LocalFileStorageAdapter implements StorageAdapter {
  readonly rootDir: string;

  constructor(rootDir = resolveAutopicHome()) {
    this.rootDir = rootDir;
  }

  async saveRun(result: AgentRunResult): Promise<void> {
    const runDir = this.runDir(result.runId);
    await fs.mkdir(runDir, { recursive: true });
    await fs.writeFile(path.join(runDir, 'run.json'), JSON.stringify(result, null, 2), 'utf8');
    await fs.writeFile(path.join(this.rootDir, 'latest-run.txt'), result.runId, 'utf8');
  }

  async loadRun(runId: string): Promise<AgentRunResult> {
    const raw = await fs.readFile(path.join(this.runDir(runId), 'run.json'), 'utf8');
    return JSON.parse(raw) as AgentRunResult;
  }

  async loadLatestRun(): Promise<AgentRunResult | undefined> {
    try {
      const runId = (await fs.readFile(path.join(this.rootDir, 'latest-run.txt'), 'utf8')).trim();
      if (!runId) return undefined;
      return this.loadRun(runId);
    } catch {
      return undefined;
    }
  }

  async saveDraft(runId: string, draft: ContentDraft): Promise<void> {
    const run = await this.loadRun(runId);
    const drafts = [...run.drafts.filter((item) => item.id !== draft.id), draft];
    await this.saveRun({ ...run, drafts });
  }

  async saveArtifact(runId: string, artifact: ExportArtifact, content: string): Promise<ExportArtifact> {
    const runDir = this.runDir(runId);
    await fs.mkdir(runDir, { recursive: true });
    const filename = artifact.format === 'markdown' ? `${artifact.id}.md` : `${artifact.id}.json`;
    const artifactPath = path.join(runDir, filename);
    await fs.writeFile(artifactPath, content, 'utf8');
    const savedArtifact = { ...artifact, path: artifactPath };
    const run = await this.loadRun(runId);
    await this.saveRun({ ...run, artifacts: [...run.artifacts, savedArtifact] });
    return savedArtifact;
  }

  private runDir(runId: string): string {
    return path.join(this.rootDir, 'runs', runId);
  }
}
