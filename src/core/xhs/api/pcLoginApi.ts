import { generateA1, generateHeaders, generateWebId, parseCookies, spliceUrl, stringifyCookies } from '../signing';
import { mergeCookies, xhsFetchJson } from '../http';
import crypto from 'node:crypto';

export class XhsPcLoginApi {
  readonly baseUrl = 'https://edith.xiaohongshu.com';
  readonly asUrl = 'https://as.xiaohongshu.com';

  async generateInitCookies(): Promise<Record<string, string>> {
    const ts = Date.now();
    const a1 = generateA1();
    const cookies: Record<string, string> = {
      abRequestId: cryptoRandomUuid(),
      ets: String(ts),
      webBuild: '6.7.4',
      xsecappid: 'xhs-pc-web',
      loadts: String(ts + Math.floor(50 + Math.random() * 150)),
      a1,
      webId: generateWebId(a1)
    };
    const secPoisonId = await this.fetchSecCookies(cookies);
    if (secPoisonId) cookies.sec_poison_id = secPoisonId;
    const gid = await this.fetchGid(cookies);
    if (gid) cookies.gid = gid;
    return cookies;
  }

  async generateQrcode(cookies: Record<string, string>): Promise<any> {
    const api = '/api/sns/web/v1/login/qrcode/create';
    const data = { qr_type: 1 };
    const { headers, body } = generateHeaders(cookies.a1, api, data);
    const { json, cookies: updates } = await xhsFetchJson<any>(this.baseUrl + api, {
      method: 'POST',
      headers,
      body,
      cookies
    });
    mergeCookies(cookies, updates);
    if (!json?.success) throw new Error(json?.msg || 'QR create failed');
    const payload = json.data || {};
    if (!payload.qr_id || !payload.code || !payload.url) throw new Error('二维码响应缺少必要字段');
    return { cookies, qr_id: payload.qr_id, code: payload.code, qr_url: payload.url };
  }

  async loginActivate(cookies: Record<string, string>): Promise<any> {
    const api = '/api/sns/web/v1/login/activate';
    const data = {};
    const { headers, body } = generateHeaders(cookies.a1, api, data);
    const { json, cookies: updates } = await xhsFetchJson<any>(this.baseUrl + api, {
      method: 'POST',
      headers,
      body,
      cookies
    });
    mergeCookies(cookies, updates);
    const loginInfo = json?.data?.login_info;
    if (json?.success && loginInfo?.session) cookies.web_session = loginInfo.session;
    return json;
  }

  async checkQrcodeStatus(qrId: string, code: string, cookies: Record<string, string>): Promise<any> {
    const api = '/api/qrcode/userinfo';
    const data = { qrId, code };
    const { headers, body } = generateHeaders(cookies.a1, api, data);
    headers['service-tag'] = 'webcn';
    let json: any;
    let updates: Record<string, string> = {};
    try {
      const result = await xhsFetchJson<any>(this.baseUrl + api, {
        method: 'POST',
        headers,
        body,
        cookies
      });
      json = result.json;
      updates = result.cookies;
    } catch (error: any) {
      return {
        success: false,
        message: formatLoginRiskError(error),
        status: 'risk',
        code: error?.code || error?.status,
        cookies,
        raw: error?.raw
      };
    }
    mergeCookies(cookies, updates);
    const status = json?.data?.codeStatus;
    if (status == null) {
      return { success: false, message: json?.msg || '二维码状态响应缺少 codeStatus', status: 'unknown', code: json?.code, cookies, raw: json };
    }
    const statusMap: Record<number, [boolean, string]> = {
      0: [false, '请扫描二维码'],
      1: [false, '请确认登录'],
      2: [true, '验证成功'],
      3: [false, '二维码已过期']
    };
    const [success, message] = statusMap[status] || [false, `未知状态: ${status}`];
    return { success, message, status, cookies, raw: json };
  }

  async getUserInfo(cookiesInput: string | Record<string, string>): Promise<{ success: boolean; data: any; cookies: Record<string, string>; message?: string; code?: unknown; raw?: any }> {
    const cookies = typeof cookiesInput === 'string' ? parseCookies(cookiesInput) : { ...cookiesInput };
    const api = '/api/sns/web/v2/user/me';
    const { headers } = generateHeaders(cookies.a1, api);
    const { json, cookies: updates } = await xhsFetchJson<any>(this.baseUrl + api, {
      method: 'GET',
      headers,
      cookies
    });
    mergeCookies(cookies, updates);
    return { success: Boolean(json?.success), data: json?.data || {}, cookies, message: json?.msg || json?.message || '', code: json?.code, raw: json };
  }

  async sendPhoneCode(phone: string, cookies: Record<string, string>, zone = '86'): Promise<any> {
    const api = spliceUrl('/api/sns/web/v2/login/send_code', { phone, zone, type: 'login' });
    const { headers } = generateHeaders(cookies.a1, api);
    const { json } = await xhsFetchJson<any>(this.baseUrl + api, { method: 'GET', headers, cookies });
    return { success: Boolean(json?.success), message: json?.msg || '', raw: json, cookies };
  }

  async loginByPhone(phone: string, code: string, cookies: Record<string, string>, zone = '86'): Promise<any> {
    const checkApi = spliceUrl('/api/sns/web/v1/login/check_code', { phone, zone, code });
    const { headers: checkHeaders } = generateHeaders(cookies.a1, checkApi);
    const { json: checkJson } = await xhsFetchJson<any>(this.baseUrl + checkApi, { method: 'GET', headers: checkHeaders, cookies });
    if (!checkJson?.success) throw new Error(checkJson?.msg || '验证码验证失败');
    const mobileToken = checkJson?.data?.mobile_token;
    if (!mobileToken) throw new Error('验证码响应缺少 mobile_token');

    const loginApi = '/api/sns/web/v2/login/code';
    const data = { mobile_token: mobileToken, zone, phone };
    const { headers, body } = generateHeaders(cookies.a1, loginApi, data);
    const { json, cookies: updates } = await xhsFetchJson<any>(this.baseUrl + loginApi, { method: 'POST', headers, body, cookies });
    mergeCookies(cookies, updates);
    if (!json?.success) throw new Error(json?.msg || '登录失败');
    const session = json?.data?.session;
    if (!session) throw new Error('登录响应缺少 session');
    cookies.web_session = session;
    return { success: true, message: '成功', cookies, cookie_string: stringifyCookies(cookies), raw: json };
  }

  async completeQrcodeLogin(qrId: string, code: string, cookies: Record<string, string>): Promise<any> {
    const api = spliceUrl('/api/sns/web/v1/login/qrcode/status', { qr_id: qrId, code });
    const { headers } = generateHeaders(cookies.a1, api, '', 'GET');
    let json: any;
    try {
      const result = await xhsFetchJson<any>(this.baseUrl + api, { method: 'GET', headers, cookies });
      json = result.json;
      mergeCookies(cookies, result.cookies);
    } catch (error: any) {
      return { success: false, message: formatLoginRiskError(error), code: error?.code || error?.status, raw: error?.raw };
    }
    const loginInfo = json?.data?.login_info;
    if (json?.success && loginInfo?.session) cookies.web_session = loginInfo.session;
    if (json?.success && loginInfo?.secure_session) cookies.web_session_sec = loginInfo.secure_session;
    return { success: Boolean(json?.success), data: json?.data || {}, cookies, message: json?.msg || '', code: json?.code, raw: json };
  }

  static resolvedUserId(info: any): string {
    if (!info || typeof info !== 'object') return '';
    const loginInfo = info.login_info;
    if (loginInfo && typeof loginInfo === 'object' && loginInfo.user_id) return String(loginInfo.user_id);
    const basic = info.basic_info || info;
    if (basic && typeof basic === 'object' && basic.user_id) return String(basic.user_id);
    if (info.user_id) return String(info.user_id);
    if (info.userid) return String(info.userid);
    return '';
  }

  private async fetchSecCookies(cookies: Record<string, string>): Promise<string | undefined> {
    const api = '/api/sec/v1/scripting';
    const data = { callFrom: 'web', callback: '', type: 'ds', appId: 'xhs-pc-web' };
    try {
      const { headers, body } = generateHeaders(cookies.a1, api, data);
      Object.assign(headers, secHeaders());
      const { json } = await xhsFetchJson<any>(this.asUrl + api, { method: 'POST', headers, body, cookies });
      return json?.data?.secPoisonId;
    } catch {
      return undefined;
    }
  }

  private async fetchGid(cookies: Record<string, string>): Promise<string | undefined> {
    const api = '/api/sec/v1/shield/webprofile';
    const data = { platform: 'Windows', sdkVersion: '4.3.5', svn: '2', profileData: '' };
    try {
      const { headers, body } = generateHeaders(cookies.a1, api, data);
      Object.assign(headers, secHeaders());
      const { cookies: updates } = await xhsFetchJson<any>(this.asUrl + api, { method: 'POST', headers, body, cookies });
      mergeCookies(cookies, updates);
      return cookies.gid;
    } catch {
      return undefined;
    }
  }
}

function secHeaders(): Record<string, string> {
  return {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36',
    accept: 'application/json, text/plain, */*',
    'accept-language': 'zh-CN,zh;q=0.9',
    'content-type': 'application/json;charset=UTF-8',
    'sec-ch-ua': '"Google Chrome";v="147", "Not.A/Brand";v="8", "Chromium";v="147"',
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"',
    'sec-fetch-dest': 'empty',
    'sec-fetch-mode': 'cors',
    'sec-fetch-site': 'same-site',
    origin: 'https://www.xiaohongshu.com',
    referer: 'https://www.xiaohongshu.com/'
  };
}

function cryptoRandomUuid(): string {
  return crypto.randomUUID();
}

function formatLoginRiskError(error: any): string {
  const code = error?.code || error?.status;
  if (String(code) === '471') return '小红书风控 471：扫码会话被平台限制，请稍后再试，或更换账号/Cookie。';
  return error?.message || String(error);
}
