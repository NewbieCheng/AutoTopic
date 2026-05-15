import { XhsClient } from './xhsClient';
import { XhsNodeService } from './xhs/nodeService';

export interface XhsServiceOptions {
  dataDir: string;
  host?: string;
  port?: number;
}

export class XhsServiceManager {
  readonly host: string;
  readonly port: number;
  readonly baseUrl: string;
  private readonly service: XhsNodeService;

  constructor(options: XhsServiceOptions) {
    this.host = options.host || '127.0.0.1';
    this.port = options.port || 8765;
    this.baseUrl = `http://${this.host}:${this.port}`;
    this.service = new XhsNodeService(options);
  }

  async start(): Promise<void> {
    process.env.AUTOPIC_XHS_URL = this.baseUrl;
    if (await this.isHealthy()) return;
    await this.service.start();
    await this.waitForHealth();
  }

  stop(): void {
    this.service.stop();
  }

  private async isHealthy(): Promise<boolean> {
    try {
      const payload = await new XhsClient({ baseUrl: this.baseUrl }).health() as { ok?: boolean; service?: string };
      return Boolean(payload.ok && payload.service === 'autopic-xhs-node');
    } catch {
      return false;
    }
  }

  private async waitForHealth(): Promise<void> {
    const startedAt = Date.now();
    while (Date.now() - startedAt < 10000) {
      if (await this.isHealthy()) return;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error('XHS Node backend failed to start.');
  }
}
