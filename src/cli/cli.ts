#!/usr/bin/env node
import { Command } from 'commander';
import { AgentRunRequestSchema, ContentCreateRequestSchema, ExportRequestSchema, type DataSource } from '../shared/contracts';
import { autopicAgent } from '../core/pipeline';
import { listen } from '../core/httpServer';
import { startMcpStdioServer } from '../core/mcpServer';

const program = new Command();

program
  .name('autopic')
  .description('No996 Autopic agent CLI for desktop, scripts, and other AI tools.')
  .version('0.1.0');

program
  .command('run')
  .description('Compatibility alias for research: run the topic agent once and print JSON.')
  .requiredOption('-p, --prompt <prompt>', 'task prompt')
  .option('-s, --source <source...>', 'source labels, for example 小红书 抖音')
  .option('-m, --mode <mode>', 'topic-research | content-plan | publish-review', 'topic-research')
  .option('-b, --business <business>', 'business profile used during topic analysis')
  .action(async (options) => {
    const result = await autopicAgent.research(
      AgentRunRequestSchema.parse({
        prompt: options.prompt,
        mode: options.mode,
        businessProfile: options.business,
        sources: parseSources(options.source ?? [])
      })
    );
    printJson(result);
  });

program
  .command('research')
  .description('Collect source placeholders, store a local run, and generate numbered topic candidates.')
  .requiredOption('-p, --prompt <prompt>', 'research prompt')
  .option('-s, --source <source...>', 'source labels, for example 小红书 抖音 RSS')
  .option('-b, --business <business>', 'business profile used during topic analysis')
  .action(async (options) => {
    const result = await autopicAgent.research(
      AgentRunRequestSchema.parse({
        prompt: options.prompt,
        businessProfile: options.business,
        sources: parseSources(options.source ?? [])
      })
    );
    printJson(result);
  });

program
  .command('create')
  .description('Generate a short-video script or image-post draft from a selected topic number.')
  .requiredOption('-t, --topic <topic>', 'topic number, for example 1')
  .requiredOption('-b, --business <business>', 'your business context')
  .option('-r, --run-id <runId>', 'run id; defaults to latest run')
  .option('-f, --format <format>', 'short-video | image-post', 'short-video')
  .action(async (options) => {
    const result = await autopicAgent.create(
      ContentCreateRequestSchema.parse({
        runId: options.runId,
        topic: options.topic,
        business: options.business,
        format: options.format
      })
    );
    printJson(result);
  });

program
  .command('export')
  .description('Export the latest or specified run to a local JSON/Markdown artifact.')
  .option('-r, --run-id <runId>', 'run id; defaults to latest run')
  .option('-f, --format <format>', 'json | markdown', 'json')
  .action(async (options) => {
    const artifact = await autopicAgent.export(
      ExportRequestSchema.parse({
        runId: options.runId,
        format: options.format,
        target: 'local'
      })
    );
    printJson(artifact);
  });

program
  .command('serve')
  .description('Start a local HTTP API for tools that prefer REST.')
  .option('--host <host>', 'host', '127.0.0.1')
  .option('--port <port>', 'port', '4766')
  .action((options) => {
    const port = Number(options.port);
    listen({ host: options.host, port });
    process.stdout.write(`Autopic API listening on http://${options.host}:${port}\n`);
  });

program
  .command('mcp')
  .description('Start the MCP stdio server for AI tools that support MCP.')
  .action(() => {
    startMcpStdioServer();
  });

program.parseAsync();

function parseSources(labels: string[]): DataSource[] {
  return labels.map((label) => {
    if (/^https?:\/\//i.test(label)) return { type: 'url', label, url: label };
    if (label.includes('小红书')) return { type: 'xiaohongshu', label };
    if (label.includes('抖音')) return { type: 'douyin', label };
    if (/b站|bilibili/i.test(label)) return { type: 'bilibili', label };
    if (label.includes('微博')) return { type: 'weibo', label };
    if (label.includes('知乎')) return { type: 'zhihu', label };
    return { type: 'hotlist', label };
  });
}

function printJson(payload: unknown): void {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}
