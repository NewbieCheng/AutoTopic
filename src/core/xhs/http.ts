export const REQUEST_TIMEOUT = 15000;

export interface XhsResponse<T = any> {
  success: boolean;
  msg: string;
  data: T;
  cookies?: Record<string, string>;
  raw?: any;
}

export async function xhsFetchJson<T = any>(
  url: string,
  init: RequestInit & { cookies?: Record<string, string> } = {}
): Promise<{ json: T; cookies: Record<string, string> }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const headers = new Headers(init.headers);
    if (init.cookies && Object.keys(init.cookies).length) {
      headers.set('cookie', Object.entries(init.cookies).map(([key, value]) => `${key}=${value}`).join('; '));
    }
    const response = await fetch(url, { ...init, headers, signal: controller.signal });
    const text = await response.text();
    const json = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const error = new Error((json && (json.msg || json.message)) || `status code ${response.status}`);
      (error as any).status = response.status;
      (error as any).code = json?.code || response.status;
      (error as any).raw = json;
      throw error;
    }
    return { json, cookies: parseSetCookie(response.headers) };
  } finally {
    clearTimeout(timer);
  }
}

export function mergeCookies(target: Record<string, string>, updates: Record<string, string>): Record<string, string> {
  for (const [key, value] of Object.entries(updates)) target[key] = value;
  return target;
}

function parseSetCookie(headers: Headers): Record<string, string> {
  const result: Record<string, string> = {};
  const values = typeof (headers as any).getSetCookie === 'function'
    ? (headers as any).getSetCookie()
    : splitCombinedSetCookie(headers.get('set-cookie') || '');
  for (const value of values) {
    const first = value.split(';', 1)[0];
    const index = first.indexOf('=');
    if (index > 0) result[first.slice(0, index)] = first.slice(index + 1);
  }
  return result;
}

function splitCombinedSetCookie(value: string): string[] {
  if (!value) return [];
  return value.split(/,(?=\s*[^;,]+=)/g).map((item) => item.trim()).filter(Boolean);
}
