import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { XhsClient } from './xhsClient';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface XhsServiceOptions {
  dataDir: string;
  host?: string;
  port?: number;
}

export class XhsServiceManager {
  readonly host: string;
  readonly port: number;
  readonly baseUrl: string;
  private readonly dataDir: string;
  private process?: ChildProcessWithoutNullStreams;

  constructor(options: XhsServiceOptions) {
    this.host = options.host || '127.0.0.1';
    this.port = options.port || 8765;
    this.baseUrl = `http://${this.host}:${this.port}`;
    this.dataDir = options.dataDir;
  }

  async start(): Promise<void> {
    process.env.AUTOPIC_XHS_URL = this.baseUrl;
    if (await this.isHealthy()) return;

    const entry = path.resolve(__dirname, '../src-python/xhs_backend/main.py');
    const cwd = path.resolve(__dirname, '..');
    const python = process.env.AUTOPIC_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
    this.process = spawn(
      python,
      [entry, '--host', this.host, '--port', String(this.port), '--data-dir', this.dataDir],
      {
        cwd,
        env: { ...process.env, AUTOPIC_XHS_DATA_DIR: this.dataDir },
        windowsHide: true
      }
    );

    this.process.stdout.on('data', (chunk) => console.log(`[xhs] ${chunk}`.trim()));
    this.process.stderr.on('data', (chunk) => console.warn(`[xhs] ${chunk}`.trim()));
    this.process.on('exit', (code) => {
      if (code !== 0 && code !== null) console.warn(`[xhs] service exited with code ${code}`);
      this.process = undefined;
    });

    await this.waitForHealth();
  }

  stop(): void {
    if (!this.process) return;
    this.process.kill();
    this.process = undefined;
  }

  private async isHealthy(): Promise<boolean> {
    try {
      await new XhsClient({ baseUrl: this.baseUrl }).health();
      return true;
    } catch {
      return false;
    }
  }

  private async waitForHealth(): Promise<void> {
    const startedAt = Date.now();
    while (Date.now() - startedAt < 20000) {
      if (await this.isHealthy()) return;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error('XHS backend failed to start. Install Python dependencies from src-python/xhs_backend/requirements.txt and retry.');
  }
}
