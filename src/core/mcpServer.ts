import readline from 'node:readline';
import { AgentRunRequestSchema, ContentCreateRequestSchema, ExportRequestSchema } from '../shared/contracts';
import { autopicAgent } from './pipeline';

interface JsonRpcRequest {
  jsonrpc?: '2.0';
  id?: string | number | null;
  method: string;
  params?: unknown;
}

export function startMcpStdioServer() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
  });

  rl.on('line', async (line) => {
    if (!line.trim()) return;

    try {
      const request = JSON.parse(line) as JsonRpcRequest;
      const result = await handleMcpRequest(request);
      process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: request.id ?? null, result })}\n`);
    } catch (error) {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: null,
          error: {
            code: -32000,
            message: error instanceof Error ? error.message : 'Unknown MCP error'
          }
        })}\n`
      );
    }
  });
}

async function handleMcpRequest(request: JsonRpcRequest) {
  if (request.method === 'initialize') {
    return {
      protocolVersion: '2024-11-05',
      serverInfo: { name: 'no996-autopic', version: '0.1.0' },
      capabilities: { tools: {} }
    };
  }

  if (request.method === 'tools/list') {
    return {
      tools: [
        {
          name: 'autopic.research',
          description: 'Collect placeholder source data, store a run, and return numbered topic candidates.',
          inputSchema: {
            type: 'object',
            properties: {
              prompt: { type: 'string' },
              businessProfile: { type: 'string' },
              sources: { type: 'array' }
            },
            required: ['prompt']
          }
        },
        {
          name: 'autopic.create',
          description: 'Generate a short-video script or image-post draft from a selected topic number.',
          inputSchema: {
            type: 'object',
            properties: {
              runId: { type: 'string' },
              topic: { type: 'number' },
              business: { type: 'string' },
              format: { type: 'string', enum: ['short-video', 'image-post'] }
            },
            required: ['topic', 'business']
          }
        },
        {
          name: 'autopic.export',
          description: 'Export a run to a local JSON or Markdown artifact.',
          inputSchema: {
            type: 'object',
            properties: {
              runId: { type: 'string' },
              format: { type: 'string', enum: ['json', 'markdown'] },
              target: { type: 'string', enum: ['local', 'feishu'] }
            }
          }
        }
      ]
    };
  }

  if (request.method === 'tools/call') {
    const params = request.params as { name?: string; arguments?: unknown } | undefined;
    const result = await callTool(params?.name, params?.arguments ?? {});
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2)
        }
      ]
    };
  }

  if (request.method === 'notifications/initialized') {
    return {};
  }

  throw new Error(`Unsupported MCP method: ${request.method}`);
}

async function callTool(name: string | undefined, args: unknown) {
  if (name === 'autopic.research' || name === 'autopic.run') {
    return autopicAgent.research(AgentRunRequestSchema.parse(args));
  }
  if (name === 'autopic.create') {
    return autopicAgent.create(ContentCreateRequestSchema.parse(args));
  }
  if (name === 'autopic.export') {
    return autopicAgent.export(ExportRequestSchema.parse(args));
  }
  throw new Error(`Unknown tool: ${name ?? 'missing'}`);
}
