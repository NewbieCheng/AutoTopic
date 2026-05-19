import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';

export interface XhsStoreOptions {
  dataDir: string;
}

export class XhsStore {
  readonly dataDir: string;
  readonly mediaDir: string;
  readonly exportDir: string;
  readonly dbPath: string;
  private readonly keyPath: string;
  private readonly key: Buffer;
  private readonly db: Database.Database;

  constructor(options: XhsStoreOptions) {
    this.dataDir = options.dataDir;
    this.mediaDir = path.join(this.dataDir, 'media');
    this.exportDir = path.join(this.dataDir, 'exports');
    this.dbPath = path.join(this.dataDir, 'xhs.sqlite3');
    this.keyPath = path.join(this.dataDir, '.node_secret_key');
    fs.mkdirSync(this.mediaDir, { recursive: true });
    fs.mkdirSync(this.exportDir, { recursive: true });
    this.key = this.loadKey();
    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL');
    this.initDb();
  }

  close(): void {
    this.db.close();
  }

  encodeSecret(value: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `node-aes-gcm:${Buffer.concat([iv, tag, encrypted]).toString('base64url')}`;
  }

  decodeSecret(value: string): string {
    try {
      if (value.startsWith('node-aes-gcm:')) {
        const payload = Buffer.from(value.slice('node-aes-gcm:'.length), 'base64url');
        const iv = payload.subarray(0, 12);
        const tag = payload.subarray(12, 28);
        const encrypted = payload.subarray(28);
        const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
      }
      if (value.startsWith('base64:')) return Buffer.from(value.slice('base64:'.length), 'base64url').toString('utf8');
      if (!value.startsWith('fernet:')) return Buffer.from(value, 'base64url').toString('utf8');
    } catch {
      return value;
    }
    return value;
  }

  listAccounts(): any[] {
    return this.db.prepare('select * from accounts order by id desc').all().map(accountRow);
  }

  getAccount(accountId: number): any {
    const row = this.db.prepare('select * from accounts where id=?').get(accountId);
    if (!row) throw httpError(404, 'Account not found');
    return row;
  }

  latestPcAccount(): any {
    const row = this.db.prepare("select * from accounts where platform='xhs' and sub_type='pc' order by id desc limit 1").get();
    if (!row) throw httpError(400, 'No XHS PC account. Import cookies or login first.');
    return row;
  }

  getAccountCookies(accountId: number): string {
    const row = this.getAccount(accountId);
    if (row.sub_type !== 'pc') throw httpError(400, 'PC account is required');
    return this.decodeSecret(row.encrypted_cookies);
  }

  upsertAccount(input: {
    platform: string;
    sub_type: string;
    external_user_id?: string;
    nickname?: string;
    avatar_url?: string;
    status: string;
    status_message?: string;
    profile?: Record<string, unknown>;
    cookieText: string;
  }): any {
    const now = nowIso();
    const existing = input.external_user_id
      ? this.db.prepare('select id from accounts where platform=? and sub_type=? and external_user_id=?').get(input.platform, input.sub_type, input.external_user_id)
      : undefined as any;
    if (existing) {
      this.db.prepare('update accounts set nickname=?, avatar_url=?, status=?, status_message=?, profile_json=?, encrypted_cookies=?, updated_at=? where id=?')
        .run(input.nickname || '', input.avatar_url || '', input.status, input.status_message || '', JSON.stringify(input.profile || {}), this.encodeSecret(input.cookieText), now, existing.id);
      return accountRow(this.db.prepare('select * from accounts where id=?').get(existing.id));
    }
    const result = this.db.prepare('insert into accounts(platform, sub_type, external_user_id, nickname, avatar_url, status, status_message, profile_json, encrypted_cookies, created_at, updated_at) values(?,?,?,?,?,?,?,?,?,?,?)')
      .run(input.platform, input.sub_type, input.external_user_id || '', input.nickname || '', input.avatar_url || '', input.status, input.status_message || '', JSON.stringify(input.profile || {}), this.encodeSecret(input.cookieText), now, now);
    return accountRow(this.db.prepare('select * from accounts where id=?').get(result.lastInsertRowid));
  }

  updateAccountStatus(accountId: number, status: string, statusMessage = ''): any {
    this.db.prepare('update accounts set status=?, status_message=?, updated_at=? where id=?').run(status, statusMessage, nowIso(), accountId);
    return accountRow(this.db.prepare('select * from accounts where id=?').get(accountId));
  }

  deleteAccount(accountId: number): any {
    const row = this.getAccount(accountId);
    this.db.prepare('delete from accounts where id=?').run(accountId);
    return { id: row.id, status: 'deleted' };
  }

  saveNotes(accountId: number, notes: any[], commentsByNote: Record<string, any[]> = {}): any[] {
    const saved: any[] = [];
    const tx = this.db.transaction(() => {
      for (const note of notes) {
        const noteId = String(note.note_id || '').trim();
        if (!noteId) continue;
        const raw = {
          ...(note.raw && typeof note.raw === 'object' ? note.raw : {}),
          keyword: note.keyword || '',
          likes: note.likes || 0,
          collects: note.collects || 0,
          comments: note.comment_count ?? note.comments ?? 0,
          shares: note.shares || 0,
          cover_url: note.cover_url || '',
          image_urls: note.image_urls || [],
          video_url: note.video_url || ''
        };
        const existing = this.db.prepare('select id from notes where note_id=?').get(noteId) as any;
        let notePk: number;
        if (existing) {
          const current = this.db.prepare('select * from notes where id=?').get(existing.id) as any;
          this.db.prepare('update notes set account_id=?, note_url=?, title=?, content=?, author_name=?, raw_json=?, updated_at=? where id=?')
            .run(accountId, note.note_url || current.note_url || '', note.title || current.title || '', note.content || current.content || '', note.author_name || current.author_name || '', JSON.stringify(raw), nowIso(), existing.id);
          notePk = existing.id;
          this.db.prepare('delete from assets where note_id=?').run(notePk);
          if (Object.prototype.hasOwnProperty.call(commentsByNote, noteId)) this.db.prepare('delete from comments where note_id=?').run(notePk);
        } else {
          const result = this.db.prepare('insert into notes(account_id, platform, note_id, note_url, title, content, author_name, raw_json, created_at, updated_at) values(?,?,?,?,?,?,?,?,?,?)')
            .run(accountId, 'xhs', noteId, note.note_url || '', note.title || '', note.content || '', note.author_name || '', JSON.stringify(raw), nowIso(), nowIso());
          notePk = Number(result.lastInsertRowid);
        }
        for (const [index, url] of (note.image_urls?.length ? note.image_urls : (note.cover_url ? [note.cover_url] : [])).entries()) {
          this.db.prepare('insert into assets(note_id, asset_type, url, sort_order) values(?,?,?,?)').run(notePk, 'image', url, index);
        }
        if (note.video_url) this.db.prepare('insert into assets(note_id, asset_type, url, sort_order) values(?,?,?,?)').run(notePk, 'video', note.video_url, 0);
        for (const comment of commentsByNote[noteId] || []) {
          this.db.prepare('insert into comments(note_id, comment_id, user_name, user_id, content, like_count, parent_comment_id, created_at_remote, raw_json) values(?,?,?,?,?,?,?,?,?)')
            .run(notePk, comment.comment_id, comment.user_name, comment.user_id, comment.content, comment.like_count, comment.parent_comment_id, comment.created_at_remote, JSON.stringify(comment.raw_json || {}));
        }
        saved.push(noteRow(this.db.prepare('select * from notes where id=?').get(notePk)));
      }
    });
    tx();
    return saved;
  }

  listNotes(params: { q?: string; page?: number; page_size?: number }): any {
    const q = (params.q || '').trim();
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.min(200, Math.max(1, Number(params.page_size || 20)));
    const rows = q
      ? this.db.prepare('select * from notes where title like ? or content like ? or author_name like ? or note_id like ? or raw_json like ? order by id desc').all(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`)
      : this.db.prepare('select * from notes order by id desc').all();
    const items = rows.map(noteRow);
    const start = (page - 1) * pageSize;
    return { items: items.slice(start, start + pageSize), total: items.length, page, page_size: pageSize };
  }

  getNote(noteId: number): any {
    const row = this.db.prepare('select * from notes where id=?').get(noteId);
    if (!row) throw httpError(404, 'Note not found');
    return {
      ...noteRow(row),
      assets: this.db.prepare('select * from assets where note_id=? order by sort_order asc, id asc').all(noteId),
      comments: this.db.prepare('select * from comments where note_id=? order by id asc').all(noteId),
      tags: this.db.prepare('select tags.* from tags join note_tags on tags.id=note_tags.tag_id where note_tags.note_id=?').all(noteId)
    };
  }

  getNotesByIds(noteIds: number[]): any[] {
    return noteIds
      .map((noteId) => Number(noteId))
      .filter((noteId) => Number.isInteger(noteId) && noteId > 0)
      .map((noteId) => {
        try {
          return this.getNote(noteId);
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  }

  deleteNotes(noteIds: number[]): any {
    const ids = [...new Set(noteIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
    if (!ids.length) return { deleted_count: 0 };
    const placeholders = ids.map(() => '?').join(',');
    const tx = this.db.transaction(() => {
      this.db.prepare(`delete from note_tags where note_id in (${placeholders})`).run(...ids);
      this.db.prepare(`delete from comments where note_id in (${placeholders})`).run(...ids);
      this.db.prepare(`delete from assets where note_id in (${placeholders})`).run(...ids);
      this.db.prepare(`delete from notes where id in (${placeholders})`).run(...ids);
    });
    tx();
    return { deleted_count: ids.length };
  }

  noteHasComments(noteId: number): boolean {
    const row = this.db.prepare('select 1 from comments where note_id=? limit 1').get(noteId);
    return Boolean(row);
  }

  listComments(noteId: number, params: { page?: number; page_size?: number }): any {
    const page = Math.max(1, Number(params.page || 1));
    const pageSize = Math.min(200, Math.max(1, Number(params.page_size || 50)));
    const rows = this.db.prepare('select * from comments where note_id=? order by id asc').all(noteId);
    const start = (page - 1) * pageSize;
    return { items: rows.slice(start, start + pageSize), total: rows.length, page, page_size: pageSize };
  }

  listTags(): any {
    return { items: this.db.prepare('select * from tags order by id asc').all() };
  }

  tagNotes(noteIds: number[], tagNames: string[]): any {
    const tx = this.db.transaction(() => {
      const tagIds: number[] = [];
      for (const name of tagNames.map((item) => item.trim()).filter(Boolean)) {
        const existing = this.db.prepare('select id from tags where name=?').get(name) as any;
        if (existing) tagIds.push(existing.id);
        else tagIds.push(Number(this.db.prepare('insert into tags(name, color) values(?,?)').run(name, '#111111').lastInsertRowid));
      }
      for (const noteId of noteIds) {
        this.db.prepare('delete from note_tags where note_id=?').run(noteId);
        for (const tagId of tagIds) this.db.prepare('insert or ignore into note_tags(note_id, tag_id) values(?,?)').run(noteId, tagId);
      }
    });
    tx();
    return { updated_count: noteIds.length };
  }

  exportNotes(noteIds: number[], format: 'json' | 'csv', outputDir?: string): any {
    const rows = noteIds.length
      ? this.db.prepare(`select * from notes where id in (${noteIds.map(() => '?').join(',')})`).all(...noteIds)
      : [];
    const notes = rows.map(noteRow);
    const filename = `xhs-notes-${Date.now()}.${format}`;
    const targetDir = outputDir && path.isAbsolute(String(outputDir)) ? String(outputDir) : this.exportDir;
    fs.mkdirSync(targetDir, { recursive: true });
    const filePath = path.join(targetDir, filename);
    if (format === 'csv') {
      const header = ['note_id', 'title', 'author_name', 'content', 'note_url'];
      const body = notes.map((note) => header.map((key) => csvCell(note[key] || '')).join(',')).join('\n');
      fs.writeFileSync(filePath, `\ufeff${header.join(',')}\n${body}`, 'utf8');
    } else {
      fs.writeFileSync(filePath, JSON.stringify({ items: notes }, null, 2), 'utf8');
    }
    return { exported_count: notes.length, file_name: filename, file_path: filePath, download_url: `/api/files/exports/${filename}` };
  }

  exportFile(filename: string): string {
    const filePath = path.join(this.exportDir, path.basename(filename));
    if (!fs.existsSync(filePath)) throw httpError(404, 'File not found');
    return filePath;
  }

  private loadKey(): Buffer {
    if (fs.existsSync(this.keyPath)) return fs.readFileSync(this.keyPath);
    const key = crypto.randomBytes(32);
    fs.writeFileSync(this.keyPath, key);
    return key;
  }

  private initDb(): void {
    this.db.exec(`
      create table if not exists accounts (
        id integer primary key autoincrement,
        platform text not null default 'xhs',
        sub_type text not null default 'pc',
        external_user_id text,
        nickname text not null default '',
        avatar_url text not null default '',
        status text not null default 'unknown',
        status_message text not null default '',
        profile_json text not null default '{}',
        encrypted_cookies text not null default '',
        created_at text not null,
        updated_at text not null
      );
      create table if not exists notes (
        id integer primary key autoincrement,
        account_id integer not null,
        platform text not null default 'xhs',
        note_id text not null,
        note_url text not null default '',
        title text not null default '',
        content text not null default '',
        author_name text not null default '',
        raw_json text not null default '{}',
        created_at text not null,
        updated_at text not null,
        unique(note_id)
      );
      create table if not exists assets (
        id integer primary key autoincrement,
        note_id integer not null,
        asset_type text not null,
        url text not null default '',
        local_path text not null default '',
        sort_order integer not null default 0
      );
      create table if not exists comments (
        id integer primary key autoincrement,
        note_id integer not null,
        comment_id text not null,
        user_name text not null default '',
        user_id text,
        content text not null default '',
        like_count integer not null default 0,
        parent_comment_id text,
        created_at_remote text,
        raw_json text not null default '{}'
      );
      create table if not exists tags (
        id integer primary key autoincrement,
        name text not null unique,
        color text not null default '#111111'
      );
      create table if not exists note_tags (
        note_id integer not null,
        tag_id integer not null,
        primary key(note_id, tag_id)
      );
    `);
  }
}

export function httpError(status: number, detail: string): Error & { status?: number; detail?: string } {
  const error = new Error(detail) as Error & { status?: number; detail?: string };
  error.status = status;
  error.detail = detail;
  return error;
}

export function nowIso(): string {
  return new Date().toISOString();
}

function accountRow(row: any): any {
  return {
    id: row.id,
    platform: row.platform,
    sub_type: row.sub_type,
    external_user_id: row.external_user_id,
    nickname: row.nickname,
    avatar_url: row.avatar_url,
    status: row.status,
    status_message: row.status_message,
    profile: parseJson(row.profile_json, {}),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

function noteRow(row: any): any {
  const raw = parseJson<Record<string, any>>(row.raw_json, {});
  return {
    id: row.id,
    account_id: row.account_id,
    platform: row.platform,
    note_id: row.note_id,
    note_url: row.note_url,
    title: row.title,
    content: row.content,
    author_name: row.author_name,
    keyword: raw.keyword || '',
    raw_json: raw,
    likes: raw.likes || 0,
    collects: raw.collects || 0,
    comments: raw.comments || 0,
    comment_count: raw.comments || 0,
    shares: raw.shares || 0,
    cover_url: raw.cover_url || '',
    image_urls: raw.image_urls || [],
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function csvCell(value: unknown): string {
  const text = String(value).replace(/"/g, '""');
  return /[",\n\r]/.test(text) ? `"${text}"` : text;
}
