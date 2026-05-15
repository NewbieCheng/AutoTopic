import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE36_CHARS = '0123456789abcdefghijklmnopqrstuvwxyz';
const A1_CHARSET = 'abcdefghijklmnopqrstuvwxyz1234567890';
const staticVmCache = new Map<string, any>();

function quietLoad<T>(fn: () => T): T {
  const originalConsole = globalThis.console;
  try {
    (globalThis as any).console = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
    return fn();
  } finally {
    (globalThis as any).console = originalConsole;
  }
}

function staticPath(filename: string): string {
  const candidates = [
    path.join(__dirname, 'static', filename),
    path.join(__dirname, 'xhs', 'static', filename),
    path.join(process.cwd(), 'src', 'core', 'xhs', 'static', filename),
    path.join(process.cwd(), 'dist-electron', 'xhs', 'static', filename),
    path.join(process.cwd(), 'dist-cli', 'xhs', 'static', filename)
  ];
  return candidates.find((candidate) => {
    try {
      require.resolve(candidate);
      return true;
    } catch {
      return false;
    }
  }) || candidates[0];
}

function loadStatic(filename: string): any {
  if (filename === 'xhs_main_260411.js') return quietLoad(() => require(staticPath(filename)));
  const resolved = staticPath(filename);
  if (staticVmCache.has(resolved)) return staticVmCache.get(resolved);
  const module = { exports: {} as any };
  const exports = module.exports;
  const localRequire = createRequire(resolved);
  const quietConsole = { log() {}, warn() {}, error() {}, info() {}, debug() {} };
  const sandbox: Record<string, any> = {
    module,
    exports,
    require: localRequire,
    console: quietConsole,
    Buffer,
    TextEncoder,
    TextDecoder,
    Uint8Array,
    Uint16Array,
    Int32Array,
    ArrayBuffer,
    DataView,
    URL,
    URLSearchParams,
    setTimeout: setTimeout.bind(globalThis),
    clearTimeout: clearTimeout.bind(globalThis),
    setInterval: setInterval.bind(globalThis),
    clearInterval: clearInterval.bind(globalThis),
    btoa: globalThis.btoa?.bind(globalThis),
    atob: globalThis.atob?.bind(globalThis),
    crypto: crypto.webcrypto
  };
  sandbox.global = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.top = sandbox;
  sandbox.parent = sandbox;
  vm.createContext(sandbox);
  const source = fs.readFileSync(resolved, 'utf8');
  new vm.Script(source, { filename: resolved }).runInContext(sandbox);
  const loaded = module.exports && Object.keys(module.exports).length ? module.exports : sandbox;
  staticVmCache.set(resolved, loaded);
  return loaded;
}

function intToBase36(value: bigint): string {
  if (value === 0n) return '0';
  let result = '';
  let current = value;
  while (current > 0n) {
    const remainder = Number(current % 36n);
    result = BASE36_CHARS[remainder] + result;
    current /= 36n;
  }
  return result;
}

export function generateXB3TraceId(length = 16): string {
  let value = '';
  for (let i = 0; i < length; i += 1) value += 'abcdef0123456789'[Math.floor(Math.random() * 16)];
  return value;
}

export function generateSearchId(rootSearchId?: string): string {
  if (rootSearchId) return rootSearchId;
  const timestampMs = BigInt(Date.now());
  const randomPart = BigInt(Math.ceil(0x7ffffffe * Math.random()));
  return intToBase36((timestampMs << 64n) + randomPart);
}

export function generateSearchRequestId(): string {
  return `${Math.ceil(0x7ffffffe * Math.random())}-${Date.now()}`;
}

export function generateA1(): string {
  const tsHex = Date.now().toString(16);
  const randomStr = Array.from({ length: 30 }, () => A1_CHARSET[Math.floor(Math.random() * A1_CHARSET.length)]).join('');
  const aPart = `${tsHex}${randomStr}5000`;
  const crc = crc32(aPart);
  return `${aPart}${crc}`.slice(0, 52);
}

export function generateWebId(a1: string): string {
  return crypto.createHash('md5').update(a1).digest('hex');
}

export function generateXsCommon(a1: string, api: string, data: unknown = '', method = 'POST'): { xs: string; xt: number; xsCommon: string } {
  const mod = loadStatic('xhs_main_260411.js');
  const ret = quietLoad(() => mod.get_request_headers_params(api, data, a1, method));
  return { xs: ret.xs, xt: ret.xt, xsCommon: ret.xs_common };
}

export function generateXrayTraceId(): string {
  return crypto.randomBytes(16).toString('hex');
}

export function generateXRapParam(api: string, data: unknown, appId?: string): string {
  try {
    const mod = loadStatic('xhs_rap.js');
    const payload = typeof data === 'string' ? data : JSON.stringify(data ?? '', null, 0);
    return mod.generate_x_rap_param(api, payload || '', appId);
  } catch {
    return '';
  }
}

export function getRequestHeadersTemplate(): Record<string, string> {
  return {
    authority: 'edith.xiaohongshu.com',
    accept: 'application/json, text/plain, */*',
    'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6',
    'cache-control': 'no-cache',
    'content-type': 'application/json;charset=UTF-8',
    origin: 'https://www.xiaohongshu.com',
    pragma: 'no-cache',
    referer: 'https://www.xiaohongshu.com/',
    'sec-ch-ua': '"Not A(Brand";v="99", "Microsoft Edge";v="121", "Chromium";v="121"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-site',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 Edg/121.0.0.0',
    'x-b3-traceid': '',
    'x-mns': 'unload',
    'x-s': '',
    'x-s-common': '',
    'x-t': '',
    'x-xray-traceid': generateXrayTraceId()
  };
}

export function generateHeaders(a1: string, api: string, data: unknown = '', method = 'POST'): { headers: Record<string, string>; body: string } {
  const { xs, xt, xsCommon } = generateXsCommon(a1, api, data, method);
  const headers = getRequestHeadersTemplate();
  headers['x-s'] = xs;
  headers['x-t'] = String(xt);
  headers['x-s-common'] = xsCommon;
  headers['x-b3-traceid'] = generateXB3TraceId();
  const body = data ? JSON.stringify(data, null, 0) : '';
  return { headers, body };
}

export function spliceUrl(api: string, params: Record<string, unknown>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) query.append(key, value == null ? '' : String(value));
  return `${api}?${query.toString()}`;
}

export function parseCookies(value: string | Record<string, unknown>): Record<string, string> {
  if (typeof value !== 'string') return Object.fromEntries(Object.entries(value).map(([key, val]) => [key, String(val)]));
  const result: Record<string, string> = {};
  for (const part of value.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    result[part.slice(0, index).trim()] = part.slice(index + 1).trim();
  }
  return result;
}

export function stringifyCookies(cookies: Record<string, unknown>): string {
  return Object.entries(cookies).map(([key, value]) => `${key}=${String(value)}`).join('; ');
}

export function cookiesForFetch(cookies: Record<string, unknown>): string {
  return stringifyCookies(cookies);
}

function crc32(text: string): number {
  let crc = 0xffffffff;
  for (let i = 0; i < text.length; i += 1) {
    crc ^= text.charCodeAt(i);
    for (let j = 0; j < 8; j += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
