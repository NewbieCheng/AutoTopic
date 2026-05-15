import { generateHeaders, generateSearchId, generateSearchRequestId, generateXRapParam, parseCookies, spliceUrl } from '../signing';
import { xhsFetchJson } from '../http';

export class XhsPcApi {
  readonly baseUrl = 'https://edith.xiaohongshu.com';

  async getHomefeedAllChannel(cookiesStr: string): Promise<any> {
    return this.get('/api/sns/web/v1/homefeed/category', cookiesStr);
  }

  async getHomefeedRecommend(input: {
    category: string;
    cursor_score?: string;
    refresh_type?: number;
    note_index?: number;
    cookies_str: string;
  }): Promise<any> {
    const api = '/api/sns/web/v1/homefeed';
    const data = {
      cursor_score: input.cursor_score || '',
      num: 20,
      refresh_type: input.refresh_type || 1,
      note_index: input.note_index || 0,
      unread_begin_note_id: '',
      unread_end_note_id: '',
      unread_note_count: 0,
      category: input.category,
      search_key: '',
      need_num: 10,
      image_formats: ['jpg', 'webp', 'avif'],
      need_filter_image: false
    };
    return this.post(api, data, input.cookies_str);
  }

  async getUserAllNotes(userUrl: string, cookiesStr: string): Promise<any[]> {
    const parsed = new URL(userUrl);
    const userId = parsed.pathname.split('/').filter(Boolean).pop() || '';
    const xsecToken = parsed.searchParams.get('xsec_token') || '';
    const xsecSource = parsed.searchParams.get('xsec_source') || 'pc_search';
    let cursor = '';
    const notes: any[] = [];
    for (;;) {
      const api = spliceUrl('/api/sns/web/v1/user_posted', {
        num: '30',
        cursor,
        user_id: userId,
        image_formats: 'jpg,webp,avif',
        xsec_token: xsecToken,
        xsec_source: xsecSource
      });
      const payload = await this.get(api, cookiesStr);
      const data = payload.data || {};
      notes.push(...(data.notes || []));
      cursor = String(data.cursor || '');
      if (!data.has_more || !(data.notes || []).length) break;
    }
    return notes;
  }

  async getNoteInfo(url: string, cookiesStr: string): Promise<any> {
    const parsed = new URL(url);
    const noteId = parsed.pathname.split('/').filter(Boolean).pop() || '';
    const api = '/api/sns/web/v1/feed';
    const data = {
      source_note_id: noteId,
      image_formats: ['jpg', 'webp', 'avif'],
      extra: { need_body_topic: '1' },
      xsec_source: parsed.searchParams.get('xsec_source') || 'pc_search',
      xsec_token: parsed.searchParams.get('xsec_token') || ''
    };
    const { headers, body } = this.signedRequest(api, data, cookiesStr, 'POST');
    const rapParam = generateXRapParam(api, body);
    if (rapParam) headers['x-rap-param'] = rapParam;
    headers['xy-direction'] = '13';
    const { json } = await xhsFetchJson<any>(this.baseUrl + api, {
      method: 'POST',
      headers,
      body,
      cookies: parseCookies(cookiesStr)
    });
    return this.unwrap(json);
  }

  async searchNote(input: {
    query: string;
    cookies_str: string;
    page?: number;
    sort_type_choice?: number;
    note_type?: number;
    note_time?: number;
    note_range?: number;
    pos_distance?: number;
    geo?: string;
    search_id?: string;
  }): Promise<any> {
    const api = '/api/sns/web/v1/search/notes';
    const data = {
      keyword: input.query,
      page: input.page || 1,
      page_size: 20,
      search_id: generateSearchId(input.search_id),
      sort: 'general',
      note_type: 0,
      ext_flags: [],
      filters: [
        { tags: [sortType(input.sort_type_choice || 0)], type: 'sort_type' },
        { tags: [noteType(input.note_type || 0)], type: 'filter_note_type' },
        { tags: [noteTime(input.note_time || 0)], type: 'filter_note_time' },
        { tags: [noteRange(input.note_range || 0)], type: 'filter_note_range' },
        { tags: [posDistance(input.pos_distance || 0)], type: 'filter_pos_distance' }
      ],
      geo: input.geo || '',
      image_formats: ['jpg', 'webp', 'avif']
    };
    return this.post(api, data, input.cookies_str, { rap: true });
  }

  async searchSomeNote(query: string, requireNum: number, cookiesStr: string): Promise<any[]> {
    const notes: any[] = [];
    for (let page = 1; notes.length < requireNum; page += 1) {
      const payload = await this.searchNote({ query, cookies_str: cookiesStr, page });
      const data = payload.data || {};
      const items = data.items || data.notes || data.list || [];
      notes.push(...items);
      if (!data.has_more || !items.length) break;
    }
    return notes.slice(0, requireNum);
  }

  async searchUser(query: string, cookiesStr: string, page = 1): Promise<any> {
    const api = '/api/sns/web/v1/search/usersearch';
    const data = {
      search_user_request: {
        keyword: query,
        search_id: generateSearchId(),
        page,
        page_size: 15,
        biz_type: 'web_search_user',
        request_id: generateSearchRequestId()
      }
    };
    return this.post(api, data, cookiesStr);
  }

  async getNoteAllComment(url: string, cookiesStr: string): Promise<any[]> {
    const parsed = new URL(url);
    const noteId = parsed.pathname.split('/').filter(Boolean).pop() || '';
    const xsecToken = parsed.searchParams.get('xsec_token') || '';
    const comments = await this.getNoteAllOutComment(noteId, xsecToken, cookiesStr);
    for (const comment of comments) await this.fillInnerComments(comment, xsecToken, cookiesStr);
    return comments;
  }

  private async getNoteAllOutComment(noteId: string, xsecToken: string, cookiesStr: string): Promise<any[]> {
    let cursor = '';
    const comments: any[] = [];
    for (;;) {
      const api = spliceUrl('/api/sns/web/v2/comment/page', {
        note_id: noteId,
        cursor,
        top_comment_id: '',
        image_formats: 'jpg,webp,avif',
        xsec_token: xsecToken
      });
      const payload = await this.get(api, cookiesStr);
      const data = payload.data || {};
      comments.push(...(data.comments || []));
      cursor = String(data.cursor || '');
      if (!data.has_more || !(data.comments || []).length) break;
    }
    return comments;
  }

  private async fillInnerComments(comment: any, xsecToken: string, cookiesStr: string): Promise<void> {
    if (!comment?.sub_comment_has_more) return;
    let cursor = comment.sub_comment_cursor || '';
    const subComments = comment.sub_comments || [];
    for (;;) {
      const api = spliceUrl('/api/sns/web/v2/comment/sub/page', {
        note_id: comment.note_id,
        root_comment_id: comment.id,
        num: '10',
        cursor,
        image_formats: 'jpg,webp,avif',
        top_comment_id: '',
        xsec_token: xsecToken
      });
      const payload = await this.get(api, cookiesStr);
      const data = payload.data || {};
      subComments.push(...(data.comments || []));
      cursor = String(data.cursor || '');
      if (!data.has_more || !(data.comments || []).length) break;
    }
    comment.sub_comments = subComments;
  }

  private async get(api: string, cookiesStr: string): Promise<any> {
    const { headers } = this.signedRequest(api, '', cookiesStr, 'GET');
    const { json } = await xhsFetchJson<any>(this.baseUrl + api, {
      method: 'GET',
      headers,
      cookies: parseCookies(cookiesStr)
    });
    return this.unwrap(json);
  }

  private async post(api: string, data: unknown, cookiesStr: string, options: { rap?: boolean } = {}): Promise<any> {
    const { headers, body } = this.signedRequest(api, data, cookiesStr, 'POST');
    if (options.rap) {
      const rapParam = generateXRapParam(api, body);
      if (rapParam) headers['x-rap-param'] = rapParam;
    }
    const { json } = await xhsFetchJson<any>(this.baseUrl + api, {
      method: 'POST',
      headers,
      body,
      cookies: parseCookies(cookiesStr)
    });
    return this.unwrap(json);
  }

  private signedRequest(api: string, data: unknown, cookiesStr: string, method: string): { headers: Record<string, string>; body: string } {
    const cookies = parseCookies(cookiesStr);
    if (!cookies.a1) throw new Error('Cookie missing a1');
    return generateHeaders(cookies.a1, api, data, method);
  }

  private unwrap(json: any): any {
    if (!json?.success) throw new Error(json?.msg || 'XHS request failed');
    return json;
  }
}

function sortType(choice: number): string {
  return ['general', 'time_descending', 'popularity_descending', 'comment_descending', 'collect_descending'][choice] || 'general';
}

function noteType(choice: number): string {
  return choice === 1 ? '视频笔记' : choice === 2 ? '普通笔记' : '不限';
}

function noteTime(choice: number): string {
  return choice === 1 ? '一天内' : choice === 2 ? '一周内' : choice === 3 ? '半年内' : '不限';
}

function noteRange(choice: number): string {
  return choice === 1 ? '已看过' : choice === 2 ? '未看过' : choice === 3 ? '已关注' : '不限';
}

function posDistance(choice: number): string {
  return choice === 1 ? '同城' : choice === 2 ? '附近' : '不限';
}
