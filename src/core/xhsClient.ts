export interface XhsClientOptions {
  baseUrl?: string;
}

export class XhsClient {
  readonly baseUrl: string;

  constructor(options: XhsClientOptions = {}) {
    this.baseUrl = (options.baseUrl || process.env.AUTOPIC_XHS_URL || 'http://127.0.0.1:8765').replace(/\/$/, '');
  }

  health(): Promise<unknown> {
    return this.request('/api/health');
  }

  listAccounts(): Promise<unknown> {
    return this.request('/api/accounts');
  }

  importCookie(payload: unknown): Promise<unknown> {
    return this.request('/api/accounts/import-cookie', { method: 'POST', body: payload });
  }

  checkAccount(accountId: number): Promise<unknown> {
    return this.request(`/api/accounts/${accountId}/check`, { method: 'POST' });
  }

  deleteAccount(accountId: number): Promise<unknown> {
    return this.request(`/api/accounts/${accountId}`, { method: 'DELETE' });
  }

  startQrLogin(): Promise<unknown> {
    return this.request('/api/login-sessions/qr', { method: 'POST' });
  }

  checkQrLogin(payload: unknown): Promise<unknown> {
    return this.request('/api/login-sessions/qr/check', { method: 'POST', body: payload });
  }

  sendPhoneCode(payload: unknown): Promise<unknown> {
    return this.request('/api/login-sessions/phone/send-code', { method: 'POST', body: payload });
  }

  confirmPhoneLogin(payload: unknown): Promise<unknown> {
    return this.request('/api/login-sessions/phone/confirm', { method: 'POST', body: payload });
  }

  crawlSearch(payload: unknown): Promise<unknown> {
    return this.request('/api/xhs/crawl/search', { method: 'POST', body: payload });
  }

  crawlUrls(payload: unknown): Promise<unknown> {
    return this.request('/api/xhs/crawl/urls', { method: 'POST', body: payload });
  }

  crawlUserNotes(payload: unknown): Promise<unknown> {
    return this.request('/api/xhs/crawl/user-notes', { method: 'POST', body: payload });
  }

  crawlHomefeed(payload: unknown): Promise<unknown> {
    return this.request('/api/xhs/crawl/homefeed', { method: 'POST', body: payload });
  }

  searchUsers(payload: unknown): Promise<unknown> {
    return this.request('/api/xhs/search/users', { method: 'POST', body: payload });
  }

  listNotes(params: Record<string, string | number | boolean | undefined> = {}): Promise<unknown> {
    return this.request(`/api/notes${toQuery(params)}`);
  }

  getNote(noteId: number): Promise<unknown> {
    return this.request(`/api/notes/${noteId}`);
  }

  listComments(noteId: number, params: Record<string, string | number | boolean | undefined> = {}): Promise<unknown> {
    return this.request(`/api/notes/${noteId}/comments${toQuery(params)}`);
  }

  listTags(): Promise<unknown> {
    return this.request('/api/tags');
  }

  tagNotes(payload: unknown): Promise<unknown> {
    return this.request('/api/notes/batch-tag', { method: 'POST', body: payload });
  }

  deleteNotes(payload: { note_ids: number[] }): Promise<unknown> {
    return this.request('/api/notes', { method: 'DELETE', body: payload });
  }

  exportNotes(payload: { note_ids: number[]; format?: 'json' | 'csv'; export_dir?: string }): Promise<unknown> {
    const format = payload.format || 'csv';
    return this.request(`/api/notes/export?format=${encodeURIComponent(format)}`, {
      method: 'POST',
      body: payload
    });
  }

  private async request(path: string, init: { method?: string; body?: unknown } = {}): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: init.method || 'GET',
      headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body)
    });
    const text = await response.text();
    const payload = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const message = payload?.detail || payload?.error || response.statusText;
      throw new Error(typeof message === 'string' ? message : JSON.stringify(message));
    }
    return payload;
  }
}

function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}
