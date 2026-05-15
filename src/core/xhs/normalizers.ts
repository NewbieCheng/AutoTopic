export function metric(value: unknown): number {
  if (value == null) return 0;
  if (typeof value === 'number') return Math.trunc(value);
  const text = String(value).trim().replace(/,/g, '');
  if (!text) return 0;
  const multiplier = text.endsWith('万') || text.toLowerCase().endsWith('w') ? 10000 : 1;
  const match = text.match(/\d+(?:\.\d+)?/);
  return match ? Math.trunc(Number(match[0]) * multiplier) : 0;
}

export function firstUrl(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.length) return firstUrl(value[0]);
  if (value && typeof value === 'object') {
    const item = value as Record<string, any>;
    const infoList = item.info_list;
    if (Array.isArray(infoList)) {
      const preferred = infoList.find((info) => info?.image_scene === 'WB_DFT' && info?.url)
        || infoList.find((info) => info?.url)
        || infoList[0];
      if (preferred?.url) return String(preferred.url);
    }
    for (const key of ['url_default', 'url', 'src', 'url_pre']) {
      if (item[key]) return String(item[key]);
    }
    for (const key of ['info_list', 'image_list', 'images']) {
      if (item[key]) return firstUrl(item[key]);
    }
  }
  return '';
}

export function allUrls(value: unknown): string[] {
  if (typeof value === 'string') return value ? [value] : [];
  if (Array.isArray(value)) return unique(value.map((item) => firstUrl(item)).filter(Boolean));
  if (value && typeof value === 'object') {
    const item = value as Record<string, any>;
    const urls = firstUrl(item) ? [firstUrl(item)] : [];
    for (const key of ['image_list', 'images']) urls.push(...allUrls(item[key]));
    return unique(urls);
  }
  return [];
}

export function noteUrl(noteId: string, item: Record<string, any>, card: Record<string, any>): string {
  const xsecToken = card.xsec_token || item.xsec_token || '';
  if (noteId && xsecToken) {
    const xsecSource = card.xsec_source || item.xsec_source || 'pc_feed';
    return `https://www.xiaohongshu.com/explore/${noteId}?xsec_token=${encodeURIComponent(xsecToken)}&xsec_source=${encodeURIComponent(xsecSource)}`;
  }
  for (const value of [card.note_url, card.url, card.share_url, item.note_url, item.url, item.share_url]) {
    if (typeof value === 'string' && value) return value;
  }
  return noteId ? `https://www.xiaohongshu.com/explore/${noteId}` : '';
}

export function normalizeSearchItem(item: Record<string, any>): Record<string, any> {
  const card = item.note_card || item.note || item;
  const author = card.user || card.author || {};
  const interact = card.interact_info || card.interaction || {};
  const noteId = String(card.note_id || card.id || item.id || '');
  return {
    note_id: noteId,
    note_url: noteUrl(noteId, item, card),
    title: card.display_title || card.title || '',
    content: textValue(card.desc || card.content || card.note_content || card.description || item.desc || item.content || item.note_content),
    author_name: author.nickname || author.name || '',
    cover_url: firstUrl(card.cover || card.image_list || card.images),
    image_urls: allUrls(card.image_list || card.images || card.cover),
    likes: metric(interact.liked_count || interact.likes),
    collects: metric(interact.collected_count || interact.collects),
    comments: metric(interact.comment_count || interact.comments),
    shares: metric(interact.share_count || interact.shared_count || interact.shares),
    raw: item
  };
}

export function normalizeDetail(rawPayload: Record<string, any>, sourceUrl = ''): Record<string, any> {
  const data = rawPayload?.data || {};
  const items = data.items || [];
  const item = Array.isArray(items) && items[0] && typeof items[0] === 'object' ? items[0] : data;
  const normalized = normalizeSearchItem(item && typeof item === 'object' ? item : {});
  const card = item?.note_card || item?.note || item || {};
  normalized.content = textValue(card.desc || card.content || card.note_content || card.description || item?.desc || item?.content || normalized.content);
  normalized.note_url = sourceUrl || normalized.note_url || '';
  normalized.image_urls = allUrls(card.image_list || card.images || card.cover);
  normalized.video_url = String(card.video_addr || card.video_url || '');
  normalized.raw = rawPayload;
  return normalized;
}

export function normalizeComments(rawPayload: unknown): Record<string, any>[] {
  let rawComments: any[] = [];
  if (Array.isArray(rawPayload)) rawComments = rawPayload;
  else if (rawPayload && typeof rawPayload === 'object') {
    const data = (rawPayload as Record<string, any>).data;
    rawComments = data?.comments || data?.items || data?.list || [];
  }
  return walkComments(rawComments.filter((item) => item && typeof item === 'object'));
}

function walkComments(items: Record<string, any>[], parent: string | null = null): Record<string, any>[] {
  const output: Record<string, any>[] = [];
  for (const comment of items) {
    const user = comment.user_info || comment.user || comment.author || {};
    const cid = String(comment.comment_id || comment.id || comment.commentId || '');
    if (cid) {
      output.push({
        comment_id: cid,
        user_name: String(user.nickname || user.name || comment.user_name || ''),
        user_id: String(user.user_id || user.id || comment.user_id || '') || null,
        content: String(comment.content || comment.text || comment.desc || ''),
        like_count: metric(comment.like_count || comment.liked_count || comment.likes),
        parent_comment_id: parent,
        created_at_remote: comment.create_time || comment.created_at || comment.time,
        raw_json: comment
      });
    }
    const children = ['sub_comments', 'sub_comment', 'comments', 'replies', 'children']
      .map((key) => comment[key])
      .find((value) => Array.isArray(value)) || [];
    output.push(...walkComments(children.filter((child: unknown) => child && typeof child === 'object'), cid || parent));
  }
  return output;
}

function unique(values: string[]): string[] {
  return values.filter((value, index) => value && values.indexOf(value) === index);
}

function textValue(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join('\n');
  if (typeof value === 'object') {
    const item = value as Record<string, any>;
    for (const key of ['text', 'content', 'desc', 'value']) {
      const text = textValue(item[key]);
      if (text) return text;
    }
  }
  return String(value || '');
}
