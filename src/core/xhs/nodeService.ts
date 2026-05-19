import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { URL } from 'node:url';
import { InsightRunCreateRequestSchema } from '../../shared/contracts';
import { XhsPcApi } from './api/pcApi';
import { XhsPcLoginApi } from './api/pcLoginApi';
import { InsightService, InsightStore } from './insights';
import { normalizeComments, normalizeDetail, normalizeSearchItem } from './normalizers';
import { httpError, XhsStore } from './store';
import { parseCookies, stringifyCookies } from './signing';

export interface XhsNodeServiceOptions {
  dataDir: string;
  host?: string;
  port?: number;
}

export class XhsNodeService {
  readonly host: string;
  readonly port: number;
  readonly baseUrl: string;
  readonly store: XhsStore;
  private readonly insightStore: InsightStore;
  private readonly insightService: InsightService;
  private readonly pcApi = new XhsPcApi();
  private readonly loginApi = new XhsPcLoginApi();
  private server?: http.Server;

  constructor(options: XhsNodeServiceOptions) {
    this.host = options.host || '127.0.0.1';
    this.port = options.port || 8765;
    this.baseUrl = `http://${this.host}:${this.port}`;
    this.store = new XhsStore({ dataDir: options.dataDir });
    this.insightStore = new InsightStore(options.dataDir);
    this.insightService = new InsightService(this.store, this.insightStore);
  }

  async start(): Promise<void> {
    process.env.AUTOPIC_XHS_URL = this.baseUrl;
    if (this.server) return;
    this.server = http.createServer((req, res) => {
      this.handle(req, res).catch((error) => this.sendError(res, error));
    });
    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(this.port, this.host, () => {
        this.server!.off('error', reject);
        resolve();
      });
    });
  }

  stop(): void {
    this.server?.close();
    this.server = undefined;
    this.store.close();
  }

  async route(method: string, pathname: string, query: URLSearchParams, body: any): Promise<{ status?: number; body: any; headers?: Record<string, string> }> {
    if (method === 'GET' && pathname === '/api/health') {
      return { body: { ok: true, service: 'autopic-xhs-node', runtime: 'node', db: this.store.dbPath } };
    }
    if (method === 'GET' && pathname === '/api/accounts') return { body: { items: this.store.listAccounts() } };
    if (method === 'POST' && pathname === '/api/accounts/import-cookie') return { body: await this.importCookie(body) };
    if (method === 'POST' && /^\/api\/accounts\/\d+\/check$/.test(pathname)) return { body: await this.checkAccount(Number(pathname.split('/')[3])) };
    if (method === 'DELETE' && /^\/api\/accounts\/\d+$/.test(pathname)) return { body: this.store.deleteAccount(Number(pathname.split('/')[3])) };
    if (method === 'POST' && pathname === '/api/login-sessions/qr') return { body: await this.createQrLogin() };
    if (method === 'POST' && pathname === '/api/login-sessions/qr/check') return { body: await this.checkQrLogin(body) };
    if (method === 'POST' && pathname === '/api/login-sessions/phone/send-code') return { body: await this.sendPhoneCode(body) };
    if (method === 'POST' && pathname === '/api/login-sessions/phone/confirm') return { body: await this.confirmPhoneLogin(body) };
    if (method === 'POST' && pathname === '/api/xhs/crawl/search') return { body: await this.crawlSearch(body) };
    if (method === 'POST' && pathname === '/api/xhs/crawl/urls') return { body: await this.crawlUrls(body) };
    if (method === 'POST' && pathname === '/api/xhs/crawl/user-notes') return { body: await this.crawlUserNotes(body) };
    if (method === 'POST' && pathname === '/api/xhs/crawl/homefeed') return { body: await this.crawlHomefeed(body) };
    if (method === 'POST' && pathname === '/api/xhs/search/users') return { body: await this.searchUsers(body) };
    if (method === 'GET' && pathname === '/api/notes') return { body: this.store.listNotes(Object.fromEntries(query.entries())) };
    if (method === 'DELETE' && pathname === '/api/notes') return { body: this.store.deleteNotes(body.note_ids || []) };
    if (method === 'GET' && /^\/api\/notes\/\d+$/.test(pathname)) return { body: await this.getNoteWithFreshDetail(Number(pathname.split('/')[3])) };
    if (method === 'GET' && /^\/api\/notes\/\d+\/comments$/.test(pathname)) return { body: this.store.listComments(Number(pathname.split('/')[3]), Object.fromEntries(query.entries())) };
    if (method === 'GET' && pathname === '/api/tags') return { body: this.store.listTags() };
    if (method === 'POST' && pathname === '/api/notes/batch-tag') return { body: this.store.tagNotes(body.note_ids || [], body.tag_names || []) };
    if (method === 'POST' && pathname === '/api/notes/export') return { body: this.store.exportNotes(Array.isArray(body) ? body : body.note_ids || [], (query.get('format') || body.format || 'csv') as 'json' | 'csv', body.export_dir || body.output_dir) };
    if (method === 'POST' && pathname === '/api/models/test') return { body: await this.testModelConnection(body) };
    if (method === 'POST' && pathname === '/api/insights/runs') return { body: await this.insightService.createRun(InsightRunCreateRequestSchema.parse(body)) };
    if (method === 'GET' && pathname === '/api/insights/runs/latest') return { body: await this.insightService.getLatestRun() || null };
    if (method === 'GET' && /^\/api\/insights\/runs\/[^/]+$/.test(pathname)) return { body: await this.insightService.getRun(pathname.split('/').pop() || '') };
    if (method === 'GET' && pathname === '/api/xhs/image') return this.proxyImage(query.get('url') || '');
    if (method === 'GET' && pathname.startsWith('/api/files/exports/')) {
      return {
        body: fs.createReadStream(this.store.exportFile(decodeURIComponent(pathname.split('/').pop() || ''))),
        headers: { 'content-type': 'application/octet-stream' }
      };
    }
    if (method === 'GET' && pathname === '/') return { body: 'Autopic XHS Node backend', headers: { 'content-type': 'text/plain; charset=utf-8' } };
    throw httpError(404, 'Not found');
  }

  private async importCookie(payload: any): Promise<any> {
    const cookieText = cookiesToString(payload.cookie_string);
    let nickname = '';
    let externalUserId = '';
    let avatarUrl = '';
    let status = 'active';
    let statusMessage = '';
    let profile: Record<string, unknown> = {};
    try {
      const result = await this.loginApi.getUserInfo(parseCookies(cookieText));
      if (!result.success) throw new Error(formatXhsAuthError(result));
      externalUserId = result.data.user_id || result.data.id || '';
      nickname = result.data.nickname || '';
      avatarUrl = result.data.images || result.data.imageb || '';
      profile = { raw: result.data };
    } catch (error) {
      throw httpError(400, error instanceof Error ? error.message : String(error));
    }
    return this.store.upsertAccount({
      platform: payload.platform || 'xhs',
      sub_type: payload.sub_type || 'pc',
      external_user_id: externalUserId,
      nickname,
      avatar_url: avatarUrl,
      status,
      status_message: statusMessage,
      profile,
      cookieText
    });
  }

  private async checkAccount(accountId: number): Promise<any> {
    const row = this.store.getAccount(accountId);
    try {
      const result = await this.loginApi.getUserInfo(this.store.decodeSecret(row.encrypted_cookies));
      if (!result.success) throw new Error(formatXhsAuthError(result));
      return this.store.updateAccountStatus(accountId, 'active', '');
    } catch (error) {
      return this.store.updateAccountStatus(accountId, 'expired', error instanceof Error ? error.message : String(error));
    }
  }

  private async createQrLogin(): Promise<any> {
    const cookies = await this.loginApi.generateInitCookies();
    await this.loginApi.loginActivate(cookies);
    const payload = await this.loginApi.generateQrcode(cookies);
    return { qr_id: payload.qr_id, code: payload.code, qr_url: payload.qr_url, cookies: payload.cookies };
  }

  private async checkQrLogin(payload: any): Promise<any> {
    const cookies = payload.cookies || {};
    const result = await this.loginApi.checkQrcodeStatus(payload.qr_id, payload.code, cookies);
    if (!result.success) return result;
    if (result.status === 2) {
      const confirmedUserId = result.raw?.data?.userId || '';
      if (!confirmedUserId) {
        return { ...result, success: false, status: 'confirmed_no_userid', message: '扫码已确认，但未返回用户 ID' };
      }
      let lastData: any = {};
      for (let attempt = 0; attempt < 3; attempt++) {
        const completion = await this.loginApi.completeQrcodeLogin(payload.qr_id, payload.code, { ...result.cookies });
        if (completion.success) {
          const completedUserId = XhsPcLoginApi.resolvedUserId(completion.data);
          let selfInfoUserId = '';
          try {
            const selfInfo = await this.loginApi.getUserInfo(completion.cookies);
            selfInfoUserId = XhsPcLoginApi.resolvedUserId(selfInfo.data);
          } catch {
            // self info 获取失败时不阻断，继续用 completedUserId 校验
          }
          if ((completedUserId && completedUserId === confirmedUserId) || (selfInfoUserId && selfInfoUserId === confirmedUserId)) {
            return { ...result, success: true, cookies: completion.cookies, user: completion.data };
          }
        }
        lastData = completion.data || {};
        if (attempt < 2) await sleep(1000);
      }
      return {
        ...result,
        success: false,
        status: 'complete_failed',
        message: `扫码已确认，但会话同步失败（期望用户=${confirmedUserId}）`
      };
    }
    return result;
  }

  private async sendPhoneCode(payload: any): Promise<any> {
    const cookies = payload.cookies || await this.loginApi.generateInitCookies();
    return this.loginApi.sendPhoneCode(payload.phone, cookies, payload.zone || '86');
  }

  private async confirmPhoneLogin(payload: any): Promise<any> {
    const result = await this.loginApi.loginByPhone(payload.phone, payload.code, payload.cookies || {}, payload.zone || '86');
    return { ...result, account: await this.importCookie({ platform: 'xhs', sub_type: 'pc', cookie_string: result.cookie_string }) };
  }

  private async crawlSearch(payload: any): Promise<any> {
    const account = payload.account_id ? this.store.getAccount(payload.account_id) : this.store.latestPcAccount();
    const cookies = this.store.getAccountCookies(account.id);
    const items: any[] = [];
    const commentsByNote: Record<string, any[]> = {};
    const maxNotes = Math.min(200, Math.max(1, Number(payload.max_notes || 20)));
    const pages = Math.min(20, Math.max(1, Number(payload.pages || 1)));
    for (let page = 1; page <= pages && items.length < maxNotes; page += 1) {
      const rawPayload = await this.pcApi.searchNote({
        query: payload.keyword,
        page,
        cookies_str: cookies,
        sort_type_choice: toBoundedInt(payload.sort_type_choice, 0, 4, 0),
        note_type: toBoundedInt(payload.note_type, 0, 2, 0),
        note_time: toBoundedInt(payload.note_time, 0, 3, 0),
        note_range: toBoundedInt(payload.note_range, 0, 3, 0),
        pos_distance: toBoundedInt(payload.pos_distance, 0, 2, 0),
        geo: typeof payload.geo === 'string' ? payload.geo : ''
      });
      const data = rawPayload?.data || {};
      const rawItems = data.items || data.notes || data.list || [];
      const pendingCommentNotes: any[] = [];
      for (const rawItem of rawItems) {
        if (!rawItem || typeof rawItem !== 'object' || ['rec_query', 'hot_query'].includes(rawItem.model_type)) continue;
        let note = normalizeSearchItem(rawItem);
        note.keyword = String(payload.keyword || '').trim();
        if (payload.fetch_detail && note.note_url) {
          await sleep(randomDelay(900, 1800));
          try {
            note = { ...normalizeDetail(await this.pcApi.getNoteInfo(note.note_url, cookies), note.note_url), keyword: note.keyword };
          } catch {
            // Keep the search card when detail fetch is unavailable.
          }
        }
        items.push(note);
        if (payload.fetch_comments && note.note_url) pendingCommentNotes.push(note);
        if (items.length >= maxNotes) break;
      }
      if (payload.fetch_comments && pendingCommentNotes.length) {
        for (const note of pendingCommentNotes) {
          await sleep(randomDelay(1800, 4200));
          const comments = await this.pcApi.getNoteAllComment(note.note_url, cookies);
          commentsByNote[note.note_id] = normalizeComments(comments);
        }
      }
      if (!data.has_more) break;
      await sleep(500);
    }
    const saved = payload.save_to_library === false ? [] : this.store.saveNotes(account.id, items, commentsByNote);
    return { items, saved_items: saved, result_count: items.length, saved_count: saved.length };
  }

  private async getNoteWithFreshDetail(notePk: number): Promise<any> {
    let note = this.store.getNote(notePk);
    if (note.content && (note.image_urls || []).length) return note;
    if (!note.note_url) return note;
    try {
      const account = note.account_id ? this.store.getAccount(note.account_id) : this.store.latestPcAccount();
      const cookies = this.store.getAccountCookies(account.id);
      const detail = normalizeDetail(await this.pcApi.getNoteInfo(note.note_url, cookies), note.note_url);
      await sleep(randomDelay(500, 1000));
      const saved = this.store.saveNotes(account.id, [{
        ...detail,
        note_id: note.note_id,
        note_url: note.note_url || detail.note_url,
        title: detail.title || note.title,
        author_name: detail.author_name || note.author_name
      }]);
      if (saved[0]?.id) note = this.store.getNote(saved[0].id);
    } catch {
      // Keep the stored search-card data when detail hydration is blocked or unavailable.
    }
    return note;
  }

  private async crawlUrls(payload: any): Promise<any> {
    const account = payload.account_id ? this.store.getAccount(payload.account_id) : this.store.latestPcAccount();
    const cookies = this.store.getAccountCookies(account.id);
    const items: any[] = [];
    const commentsByNote: Record<string, any[]> = {};
    const errors: any[] = [];
    const pendingCommentNotes: any[] = [];
    for (const url of payload.urls || []) {
      try {
        const note = normalizeDetail(await this.pcApi.getNoteInfo(url, cookies), url);
        items.push(note);
        if (payload.fetch_comments) pendingCommentNotes.push(note);
      } catch (error) {
        errors.push({ url, error: error instanceof Error ? error.message : String(error) });
      }
    }
    if (payload.fetch_comments && pendingCommentNotes.length) {
      for (const note of pendingCommentNotes) {
        await sleep(randomDelay(1800, 4200));
        const comments = await this.pcApi.getNoteAllComment(note.note_url, cookies);
        commentsByNote[note.note_id] = normalizeComments(comments);
      }
    }
    const saved = payload.save_to_library === false ? [] : this.store.saveNotes(account.id, items, commentsByNote);
    return { items, saved_items: saved, errors, result_count: items.length, saved_count: saved.length };
  }

  private async crawlUserNotes(payload: any): Promise<any> {
    const account = payload.account_id ? this.store.getAccount(payload.account_id) : this.store.latestPcAccount();
    const cookies = this.store.getAccountCookies(account.id);
    const rawItems = await this.pcApi.getUserAllNotes(payload.user_url, cookies);
    const items = rawItems.slice(0, payload.max_notes || rawItems.length).map((item) => normalizeSearchItem(item));
    const saved = payload.save_to_library === false ? [] : this.store.saveNotes(account.id, items);
    return { items, saved_items: saved, result_count: items.length, saved_count: saved.length };
  }

  private async crawlHomefeed(payload: any): Promise<any> {
    const account = payload.account_id ? this.store.getAccount(payload.account_id) : this.store.latestPcAccount();
    const cookies = this.store.getAccountCookies(account.id);
    const raw = payload.category
      ? await this.pcApi.getHomefeedRecommend({ category: payload.category, cookies_str: cookies })
      : await this.pcApi.getHomefeedAllChannel(cookies);
    const rawItems = raw?.data?.items || raw?.data?.categories || [];
    const items = Array.isArray(rawItems) ? rawItems.map((item) => typeof item === 'object' ? normalizeSearchItem(item) : item) : [];
    const saved = payload.save_to_library === false ? [] : this.store.saveNotes(account.id, items.filter((item) => item?.note_id));
    return { items, raw, saved_items: saved, result_count: items.length, saved_count: saved.length };
  }

  private async searchUsers(payload: any): Promise<any> {
    const account = payload.account_id ? this.store.getAccount(payload.account_id) : this.store.latestPcAccount();
    const cookies = this.store.getAccountCookies(account.id);
    const raw = await this.pcApi.searchUser(payload.keyword, cookies, Number(payload.page || 1));
    return { items: raw?.data?.users || [], raw };
  }

  private async testModelConnection(payload: any): Promise<any> {
    const provider = String(payload?.provider || '');
    const baseUrl = String(payload?.baseUrl || '').trim();
    const apiKey = String(payload?.apiKey || '').trim();
    const model = String(payload?.model || '').trim();
    if (!provider) throw httpError(400, '缺少服务协议类型。');
    if (!baseUrl) throw httpError(400, '缺少 Base URL。');
    if (!apiKey) throw httpError(400, '缺少 API Key。');
    if (!model) throw httpError(400, '缺少 Model ID。');

    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      if (provider === 'custom_anthropic') {
        const response = await fetch(joinApiUrl(baseUrl, '/v1/messages'), {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'content-type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01'
          },
          body: JSON.stringify({
            model,
            max_tokens: 8,
            messages: [{ role: 'user', content: 'ping' }]
          })
        });
        const text = await response.text();
        const result = safeJsonParse(text);
        if (!response.ok) throw httpError(response.status, result?.error?.message || result?.detail || 'Anthropic 连接失败。');
        return { ok: true, provider, model, latency_ms: Date.now() - startedAt, message: 'Anthropic 连接成功。' };
      }

      const response = await fetch(joinApiUrl(baseUrl, '/chat/completions'), {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 8,
          messages: [{ role: 'user', content: 'ping' }]
        })
      });
      const text = await response.text();
      const result = safeJsonParse(text);
      if (!response.ok) throw httpError(response.status, result?.error?.message || result?.detail || '模型连接失败。');
      return { ok: true, provider, model, latency_ms: Date.now() - startedAt, message: '模型连接成功。' };
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw httpError(504, '连接超时，请检查 Base URL、网络或代理设置。');
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  private async proxyImage(imageUrl: string): Promise<{ body: any; headers?: Record<string, string> }> {
    const parsed = new URL(imageUrl);
    if (!/^https?:$/.test(parsed.protocol)) throw httpError(400, 'Invalid image URL');
    const response = await fetch(parsed.toString(), {
      headers: {
        referer: 'https://www.xiaohongshu.com/',
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 Edg/121.0.0.0',
        accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
      }
    });
    if (!response.ok || !response.body) throw httpError(response.status || 502, response.statusText || 'Image fetch failed');
    return {
      body: Readable.fromWeb(response.body as any),
      headers: {
        'content-type': response.headers.get('content-type') || 'image/jpeg',
        'cache-control': 'public, max-age=3600'
      }
    };
  }

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-methods', 'GET,POST,DELETE,OPTIONS');
    res.setHeader('access-control-allow-headers', 'content-type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    const url = new URL(req.url || '/', this.baseUrl);
    const body = await readBody(req);
    const result = await this.route(req.method || 'GET', url.pathname, url.searchParams, body);
    for (const [key, value] of Object.entries(result.headers || {})) res.setHeader(key, value);
    if (result.body && typeof result.body.pipe === 'function') {
      res.writeHead(result.status || 200);
      result.body.pipe(res);
      return;
    }
    if (!res.hasHeader('content-type')) res.setHeader('content-type', 'application/json; charset=utf-8');
    res.writeHead(result.status || 200);
    res.end(typeof result.body === 'string' ? result.body : JSON.stringify(result.body));
  }

  private sendError(res: ServerResponse, error: any): void {
    const status = error?.status || 502;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.writeHead(status);
    res.end(JSON.stringify({ detail: error?.detail || error?.message || String(error) }));
  }
}

async function readBody(req: IncomingMessage): Promise<any> {
  if (req.method === 'GET' || req.method === 'HEAD') return {};
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function cookiesToString(value: string | Record<string, unknown>): string {
  if (typeof value !== 'string') return stringifyCookies(value);
  const stripped = value.trim();
  if (stripped.startsWith('{')) {
    try {
      const parsed = JSON.parse(stripped);
      if (parsed && typeof parsed === 'object') return stringifyCookies(parsed);
    } catch {
      return stripped;
    }
  }
  return stripped;
}

function joinApiUrl(baseUrl: string, endpoint: string): string {
  const normalizedBase = String(baseUrl || '').replace(/\/+$/, '');
  if (normalizedBase.endsWith('/v1') && endpoint.startsWith('/v1/')) return `${normalizedBase}${endpoint.slice(3)}`;
  return `${normalizedBase}${endpoint}`;
}

function safeJsonParse(text: string): any {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function toBoundedInt(value: unknown, min: number, max: number, fallback: number): number {
  const next = Number(value);
  if (!Number.isInteger(next) || next < min || next > max) return fallback;
  return next;
}

function randomDelay(minMs: number, maxMs: number): number {
  return minMs + Math.floor(Math.random() * Math.max(1, maxMs - minMs));
}

function formatXhsAuthError(result: any): string {
  const code = result?.code ?? result?.raw?.code;
  const message = result?.message || result?.raw?.msg || result?.raw?.message || 'Cookie is invalid or expired';
  if (code === 471 || String(code) === '471') return '小红书风控 471：当前登录 Cookie 未通过 PC Web 校验，请重新扫码或稍后再试';
  return code ? `${message} (code ${code})` : message;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
