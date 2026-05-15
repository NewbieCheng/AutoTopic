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
    startQrLogin: () => request('/api/login-sessions/qr', { method: 'POST' }),
    crawlSearch: (payload: unknown) => request('/api/xhs/crawl/search', { method: 'POST', body: payload }),
    crawlUrls: (payload: unknown) => request('/api/xhs/crawl/urls', { method: 'POST', body: payload }),
    listNotes: (params: Record<string, string | number | boolean | undefined> = {}) => request(`/api/notes${toQuery(params)}`),
    getNote: (noteId: number) => request(`/api/notes/${noteId}`),
    listComments: (noteId: number, params: Record<string, string | number | boolean | undefined> = {}) => request(`/api/notes/${noteId}/comments${toQuery(params)}`),
    listTags: () => request('/api/tags'),
    tagNotes: (payload: unknown) => request('/api/notes/batch-tag', { method: 'POST', body: payload }),
    exportNotes: (payload: { note_ids: number[]; format?: 'json' | 'csv' }) => request(`/api/notes/export?format=${payload.format || 'json'}`, { method: 'POST', body: payload.note_ids })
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
