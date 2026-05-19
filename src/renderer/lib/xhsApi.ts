// Browser fallback for the Vite preview. In Electron, preload provides the same API via IPC.
const XHS_BASE_URL = 'http://127.0.0.1:8765';

export function getXhsApi() {
  const desktopApi = (window as any).autopic?.xhs;
  if (desktopApi) return desktopApi;
  return {
    health: () => request('/api/health'),
    listAccounts: () => request('/api/accounts'),
    importCookie: (payload: unknown) => request('/api/accounts/import-cookie', { method: 'POST', body: payload }),
    checkAccount: (accountId: number) => request(`/api/accounts/${accountId}/check`, { method: 'POST' }),
    deleteAccount: (accountId: number) => request(`/api/accounts/${accountId}`, { method: 'DELETE' }),
    startQrLogin: () => request('/api/login-sessions/qr', { method: 'POST' }),
    checkQrLogin: (payload: unknown) => request('/api/login-sessions/qr/check', { method: 'POST', body: payload }),
    sendPhoneCode: (payload: unknown) => request('/api/login-sessions/phone/send-code', { method: 'POST', body: payload }),
    confirmPhoneLogin: (payload: unknown) => request('/api/login-sessions/phone/confirm', { method: 'POST', body: payload }),
    crawlSearch: (payload: unknown) => request('/api/xhs/crawl/search', { method: 'POST', body: payload }),
    crawlUrls: (payload: unknown) => request('/api/xhs/crawl/urls', { method: 'POST', body: payload }),
    crawlUserNotes: (payload: unknown) => request('/api/xhs/crawl/user-notes', { method: 'POST', body: payload }),
    crawlHomefeed: (payload: unknown) => request('/api/xhs/crawl/homefeed', { method: 'POST', body: payload }),
    searchUsers: (payload: unknown) => request('/api/xhs/search/users', { method: 'POST', body: payload }),
    listNotes: (params: Record<string, string | number | boolean | undefined> = {}) => request(`/api/notes${toQuery(params)}`),
    getNote: (noteId: number) => request(`/api/notes/${noteId}`),
    listComments: (noteId: number, params: Record<string, string | number | boolean | undefined> = {}) => request(`/api/notes/${noteId}/comments${toQuery(params)}`),
    listTags: () => request('/api/tags'),
    tagNotes: (payload: unknown) => request('/api/notes/batch-tag', { method: 'POST', body: payload }),
    deleteNotes: (payload: { note_ids: number[] }) => request('/api/notes', { method: 'DELETE', body: payload }),
    exportNotes: (payload: { note_ids: number[]; format?: 'json' | 'csv'; export_dir?: string }) => request(`/api/notes/export?format=${payload.format || 'csv'}`, { method: 'POST', body: payload }),
    testModelConnection: (payload: unknown) => request('/api/models/test', { method: 'POST', body: payload }),
    createInsightRun: (payload: unknown) => request('/api/insights/runs', { method: 'POST', body: payload }),
    getInsightRun: (runId: string) => request(`/api/insights/runs/${runId}`),
    getLatestInsightRun: () => request('/api/insights/runs/latest')
  };
}

async function request(path: string, init: { method?: string; body?: unknown } = {}) {
  const response = await fetch(`${XHS_BASE_URL}${path}`, {
    method: init.method || 'GET',
    headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body)
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(payload?.detail || payload?.error || response.statusText);
  }
  return payload;
}

function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}
