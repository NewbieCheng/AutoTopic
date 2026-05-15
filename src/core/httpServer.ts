import http from 'node:http';
import { AgentRunRequestSchema, ContentCreateRequestSchema, ExportRequestSchema } from '../shared/contracts';
import { autopicAgent } from './pipeline';

export interface ServerOptions {
  host: string;
  port: number;
}

export function createAutopicHttpServer() {
  return http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'content-type, authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && req.url === '/health') {
      sendJson(res, 200, { ok: true, service: 'autopic-agent' });
      return;
    }

    if (req.method === 'POST' && req.url === '/v1/runs') {
      try {
        const body = await readJson(req);
        const request = AgentRunRequestSchema.parse(body);
        const result = await autopicAgent.research(request);
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, 400, {
          error: error instanceof Error ? error.message : 'Invalid request'
        });
      }
      return;
    }

    if (req.method === 'POST' && req.url === '/v1/create') {
      try {
        const body = await readJson(req);
        const request = ContentCreateRequestSchema.parse(body);
        const result = await autopicAgent.create(request);
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, 400, {
          error: error instanceof Error ? error.message : 'Invalid request'
        });
      }
      return;
    }

    if (req.method === 'POST' && req.url === '/v1/export') {
      try {
        const body = await readJson(req);
        const request = ExportRequestSchema.parse(body);
        const result = await autopicAgent.export(request);
        sendJson(res, 200, result);
      } catch (error) {
        sendJson(res, 400, {
          error: error instanceof Error ? error.message : 'Invalid request'
        });
      }
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  });
}

export function listen(options: ServerOptions) {
  const server = createAutopicHttpServer();
  server.listen(options.port, options.host);
  return server;
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload, null, 2));
}

function readJson(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}
