import path from 'node:path';
import { XhsServiceManager } from './src/core/xhsService.ts';
const service = new XhsServiceManager({ dataDir: path.join(process.cwd(), '.autopic-dev-xhs') });
await service.start();
setInterval(() => {}, 1 << 30);
