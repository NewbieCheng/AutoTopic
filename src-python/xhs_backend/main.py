from __future__ import annotations

import argparse
import base64
import contextlib
import csv
import io
import json
import os
import re
import sqlite3
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from pydantic import BaseModel, Field

try:
    from cryptography.fernet import Fernet
except Exception:  # pragma: no cover - dependency is listed, fallback keeps dev diagnostics readable.
    Fernet = None


ROOT = Path(__file__).resolve().parents[2]
VENDOR_ROOT = ROOT / "vendor" / "XHS_ALL_IN_ONE"
if str(VENDOR_ROOT) not in sys.path:
    sys.path.insert(0, str(VENDOR_ROOT))

PROXY_ENV_KEYS = ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy")


@contextlib.contextmanager
def direct_xhs_request_env():
    original = {key: os.environ.get(key) for key in PROXY_ENV_KEYS}
    for key in PROXY_ENV_KEYS:
        os.environ.pop(key, None)
    cwd = Path.cwd()
    os.chdir(VENDOR_ROOT)
    try:
        yield
    finally:
        os.chdir(cwd)
        for key, value in original.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class Store:
    def __init__(self, data_dir: Path):
        self.data_dir = data_dir
        self.media_dir = data_dir / "media"
        self.export_dir = data_dir / "exports"
        self.db_path = data_dir / "xhs.sqlite3"
        self.key_path = data_dir / ".secret_key"
        data_dir.mkdir(parents=True, exist_ok=True)
        self.media_dir.mkdir(parents=True, exist_ok=True)
        self.export_dir.mkdir(parents=True, exist_ok=True)
        self.secret_key = self.load_secret_key()
        self.init_db()

    def load_secret_key(self) -> bytes:
        if self.key_path.exists():
            return self.key_path.read_bytes()
        key = Fernet.generate_key() if Fernet else base64.urlsafe_b64encode(os.urandom(32))
        self.key_path.write_bytes(key)
        return key

    def connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row
        return conn

    def init_db(self) -> None:
        with self.connect() as db:
            db.executescript(
                """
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
                """
            )


store: Store
app = FastAPI(title="Autopic XHS Backend")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def encode_secret(value: str) -> str:
    if Fernet:
        return "fernet:" + Fernet(store.secret_key).encrypt(value.encode("utf-8")).decode("ascii")
    return "base64:" + base64.urlsafe_b64encode(value.encode("utf-8")).decode("ascii")


def decode_secret(value: str) -> str:
    try:
        if value.startswith("fernet:") and Fernet:
            return Fernet(store.secret_key).decrypt(value.removeprefix("fernet:").encode("ascii")).decode("utf-8")
        if value.startswith("base64:"):
            return base64.urlsafe_b64decode(value.removeprefix("base64:").encode("ascii")).decode("utf-8")
        return base64.urlsafe_b64decode(value.encode("ascii")).decode("utf-8")
    except Exception:
        return value


def cookies_to_string(value: str | dict[str, Any]) -> str:
    if isinstance(value, dict):
        return "; ".join(f"{key}={cookie_value}" for key, cookie_value in value.items())
    stripped = value.strip()
    if stripped.startswith("{"):
        try:
            cookies = json.loads(stripped)
            if isinstance(cookies, dict):
                return cookies_to_string(cookies)
        except Exception:
            return stripped
    return stripped


def cookies_to_dict(value: str | dict[str, Any]) -> dict[str, Any]:
    if isinstance(value, dict):
        return value
    stripped = value.strip()
    if stripped.startswith("{"):
        parsed = json.loads(stripped)
        if isinstance(parsed, dict):
            return parsed
    result: dict[str, Any] = {}
    for part in stripped.split(";"):
        if "=" not in part:
            continue
        key, val = part.split("=", 1)
        result[key.strip()] = val.strip()
    return result


def metric(value: Any) -> int:
    if value is None:
        return 0
    if isinstance(value, (int, float)):
        return int(value)
    text = str(value).strip().replace(",", "")
    if not text:
        return 0
    multiplier = 10000 if text.endswith("万") or text.lower().endswith("w") else 1
    if multiplier != 1:
        text = text[:-1]
    match = re.search(r"\d+(?:\.\d+)?", text)
    return int(float(match.group(0)) * multiplier) if match else 0


def first_url(value: Any) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, list) and value:
        return first_url(value[0])
    if isinstance(value, dict):
        info_list = value.get("info_list")
        if isinstance(info_list, list) and len(info_list) > 1 and isinstance(info_list[1], dict):
            if info_list[1].get("url"):
                return str(info_list[1]["url"])
        for key in ("url_default", "url_pre", "url", "src"):
            if value.get(key):
                return str(value[key])
        for key in ("info_list", "image_list", "images"):
            if value.get(key):
                return first_url(value[key])
    return ""


def all_urls(value: Any) -> list[str]:
    if isinstance(value, str):
        return [value] if value else []
    if isinstance(value, list):
        urls: list[str] = []
        for item in value:
            urls.extend(all_urls(item))
        return [url for index, url in enumerate(urls) if url and url not in urls[:index]]
    if isinstance(value, dict):
        direct = first_url(value)
        urls = [direct] if direct else []
        for key in ("info_list", "image_list", "images"):
            if value.get(key):
                urls.extend(all_urls(value[key]))
        return [url for index, url in enumerate(urls) if url and url not in urls[:index]]
    return []


def note_url(note_id: str, item: dict[str, Any], card: dict[str, Any]) -> str:
    xsec_token = card.get("xsec_token") or item.get("xsec_token") or ""
    if note_id and xsec_token:
        xsec_source = card.get("xsec_source") or item.get("xsec_source") or "pc_feed"
        return f"https://www.xiaohongshu.com/explore/{note_id}?xsec_token={xsec_token}&xsec_source={xsec_source}"
    for value in (card.get("note_url"), card.get("url"), card.get("share_url"), item.get("note_url"), item.get("url"), item.get("share_url")):
        if isinstance(value, str) and value:
            return value
    return f"https://www.xiaohongshu.com/explore/{note_id}" if note_id else ""


def normalize_search_item(item: dict[str, Any]) -> dict[str, Any]:
    card = item.get("note_card") or item.get("note") or item
    author = card.get("user") or card.get("author") or {}
    interact = card.get("interact_info") or card.get("interaction") or {}
    note_id = str(card.get("note_id") or card.get("id") or item.get("id") or "")
    return {
        "note_id": note_id,
        "note_url": note_url(note_id, item, card),
        "title": card.get("display_title") or card.get("title") or "",
        "content": card.get("desc") or card.get("content") or "",
        "author_name": author.get("nickname") or author.get("name") or "",
        "cover_url": first_url(card.get("cover") or card.get("image_list") or card.get("images")),
        "image_urls": all_urls(card.get("image_list") or card.get("images") or card.get("cover")),
        "likes": metric(interact.get("liked_count") or interact.get("likes")),
        "collects": metric(interact.get("collected_count") or interact.get("collects")),
        "comments": metric(interact.get("comment_count") or interact.get("comments")),
        "shares": metric(interact.get("share_count") or interact.get("shares")),
        "raw": item,
    }


def normalize_detail(raw_payload: dict[str, Any], source_url: str = "") -> dict[str, Any]:
    data = (raw_payload or {}).get("data") or {}
    items = data.get("items") or []
    item = items[0] if items and isinstance(items[0], dict) else data
    normalized = normalize_search_item(item if isinstance(item, dict) else {})
    card = item.get("note_card") or item.get("note") or item if isinstance(item, dict) else {}
    normalized["note_url"] = source_url or normalized.get("note_url", "")
    normalized["image_urls"] = all_urls(card.get("image_list") or card.get("images") or card.get("cover"))
    normalized["video_url"] = str(card.get("video_addr") or card.get("video_url") or "")
    normalized["raw"] = raw_payload
    return normalized


def normalize_comments(raw_payload: Any) -> list[dict[str, Any]]:
    if isinstance(raw_payload, list):
        raw_comments = raw_payload
    else:
        data = raw_payload.get("data") if isinstance(raw_payload, dict) else {}
        if isinstance(data, dict):
            raw_comments = data.get("comments") or data.get("items") or data.get("list") or []
        else:
            raw_comments = []

    def walk(items: list[dict[str, Any]], parent: str | None = None) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for comment in items:
            user = comment.get("user_info") or comment.get("user") or comment.get("author") or {}
            cid = str(comment.get("comment_id") or comment.get("id") or comment.get("commentId") or "")
            normalized = {
                "comment_id": cid,
                "user_name": str(user.get("nickname") or user.get("name") or comment.get("user_name") or ""),
                "user_id": str(user.get("user_id") or user.get("id") or comment.get("user_id") or "") or None,
                "content": str(comment.get("content") or comment.get("text") or comment.get("desc") or ""),
                "like_count": metric(comment.get("like_count") or comment.get("liked_count") or comment.get("likes")),
                "parent_comment_id": parent,
                "created_at_remote": comment.get("create_time") or comment.get("created_at") or comment.get("time"),
                "raw_json": comment,
            }
            if cid:
                out.append(normalized)
            children = []
            for key in ("sub_comments", "sub_comment", "comments", "replies", "children"):
                if isinstance(comment.get(key), list):
                    children = comment[key]
                    break
            out.extend(walk([c for c in children if isinstance(c, dict)], cid or parent))
        return out

    return walk([c for c in raw_comments if isinstance(c, dict)])


def account_row(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "platform": row["platform"],
        "sub_type": row["sub_type"],
        "external_user_id": row["external_user_id"],
        "nickname": row["nickname"],
        "avatar_url": row["avatar_url"],
        "status": row["status"],
        "status_message": row["status_message"],
        "profile": json.loads(row["profile_json"] or "{}"),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def note_row(row: sqlite3.Row) -> dict[str, Any]:
    raw = json.loads(row["raw_json"] or "{}")
    return {
        "id": row["id"],
        "account_id": row["account_id"],
        "platform": row["platform"],
        "note_id": row["note_id"],
        "note_url": row["note_url"],
        "title": row["title"],
        "content": row["content"],
        "author_name": row["author_name"],
        "raw_json": raw,
        "likes": raw.get("likes", 0),
        "collects": raw.get("collects", 0),
        "comments": raw.get("comments", 0),
        "shares": raw.get("shares", 0),
        "cover_url": raw.get("cover_url", ""),
        "image_urls": raw.get("image_urls", []),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def get_account(account_id: int) -> sqlite3.Row:
    with store.connect() as db:
        row = db.execute("select * from accounts where id = ?", (account_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Account not found")
    return row


def latest_pc_account() -> sqlite3.Row:
    with store.connect() as db:
        row = db.execute("select * from accounts where platform='xhs' and sub_type='pc' order by id desc limit 1").fetchone()
    if row is None:
        raise HTTPException(status_code=400, detail="No XHS PC account. Import cookies or login first.")
    return row


def account_cookies(account_id: int) -> str:
    row = get_account(account_id)
    if row["sub_type"] != "pc":
        raise HTTPException(status_code=400, detail="PC account is required")
    return cookies_to_string(decode_secret(row["encrypted_cookies"]))


def xhs_api():
    with direct_xhs_request_env():
        from apis.xhs_pc_apis import XHS_Apis

        return XHS_Apis()


def xhs_login_api():
    with direct_xhs_request_env():
        from apis.xhs_pc_login_apis import XHSLoginApi

        return XHSLoginApi()


def save_notes(account_id: int, notes: list[dict[str, Any]], comments_by_note: dict[str, list[dict[str, Any]]] | None = None) -> list[dict[str, Any]]:
    comments_by_note = comments_by_note or {}
    saved: list[dict[str, Any]] = []
    with store.connect() as db:
        for note in notes:
            note_id = str(note.get("note_id") or "").strip()
            if not note_id:
                continue
            raw = {
                **(note.get("raw") if isinstance(note.get("raw"), dict) else {}),
                "likes": note.get("likes", 0),
                "collects": note.get("collects", 0),
                "comments": note.get("comments", 0),
                "shares": note.get("shares", 0),
                "cover_url": note.get("cover_url", ""),
                "image_urls": note.get("image_urls", []),
                "video_url": note.get("video_url", ""),
            }
            existing = db.execute("select id from notes where note_id = ?", (note_id,)).fetchone()
            if existing:
                db.execute(
                    "update notes set account_id=?, note_url=?, title=?, content=?, author_name=?, raw_json=?, updated_at=? where id=?",
                    (account_id, note.get("note_url", ""), note.get("title", ""), note.get("content", ""), note.get("author_name", ""), json.dumps(raw, ensure_ascii=False), now_iso(), existing["id"]),
                )
                note_pk = existing["id"]
                db.execute("delete from assets where note_id=?", (note_pk,))
                db.execute("delete from comments where note_id=?", (note_pk,))
            else:
                cur = db.execute(
                    "insert into notes(account_id, platform, note_id, note_url, title, content, author_name, raw_json, created_at, updated_at) values(?,?,?,?,?,?,?,?,?,?)",
                    (account_id, "xhs", note_id, note.get("note_url", ""), note.get("title", ""), note.get("content", ""), note.get("author_name", ""), json.dumps(raw, ensure_ascii=False), now_iso(), now_iso()),
                )
                note_pk = cur.lastrowid
            for index, url in enumerate(note.get("image_urls") or ([note.get("cover_url")] if note.get("cover_url") else [])):
                db.execute("insert into assets(note_id, asset_type, url, sort_order) values(?,?,?,?)", (note_pk, "image", url, index))
            if note.get("video_url"):
                db.execute("insert into assets(note_id, asset_type, url, sort_order) values(?,?,?,?)", (note_pk, "video", note["video_url"], 0))
            for comment in comments_by_note.get(note_id, []):
                db.execute(
                    "insert into comments(note_id, comment_id, user_name, user_id, content, like_count, parent_comment_id, created_at_remote, raw_json) values(?,?,?,?,?,?,?,?,?)",
                    (note_pk, comment["comment_id"], comment["user_name"], comment["user_id"], comment["content"], comment["like_count"], comment["parent_comment_id"], comment["created_at_remote"], json.dumps(comment["raw_json"], ensure_ascii=False)),
                )
            row = db.execute("select * from notes where id=?", (note_pk,)).fetchone()
            saved.append(note_row(row))
    return saved


class ImportCookieRequest(BaseModel):
    platform: Literal["xhs"] = "xhs"
    sub_type: Literal["pc", "creator"] = "pc"
    cookie_string: str = Field(min_length=3)


class CrawlSearchRequest(BaseModel):
    account_id: int | None = None
    keyword: str = Field(min_length=1, max_length=120)
    pages: int = Field(default=1, ge=1, le=20)
    max_notes: int = Field(default=20, ge=1, le=200)
    fetch_comments: bool = False
    save_to_library: bool = True


class CrawlUrlsRequest(BaseModel):
    account_id: int | None = None
    urls: list[str] = Field(min_length=1, max_length=50)
    fetch_comments: bool = False
    save_to_library: bool = True


class BatchTagRequest(BaseModel):
    note_ids: list[int] = Field(min_length=1)
    tag_names: list[str] = Field(default_factory=list)


@app.get("/api/health")
def health():
    return {"ok": True, "service": "autopic-xhs", "vendor": str(VENDOR_ROOT), "db": str(store.db_path)}


@app.get("/api/accounts")
def list_accounts():
    with store.connect() as db:
        rows = db.execute("select * from accounts order by id desc").fetchall()
    return {"items": [account_row(row) for row in rows]}


@app.post("/api/accounts/import-cookie")
def import_cookie(payload: ImportCookieRequest):
    cookie_text = cookies_to_string(payload.cookie_string)
    nickname = ""
    external_user_id = ""
    avatar_url = ""
    status = "active"
    status_message = ""
    profile: dict[str, Any] = {}
    try:
        api = xhs_login_api()
        with direct_xhs_request_env():
            success, data, _ = api.get_user_info(cookies_to_dict(cookie_text))
        if not success:
            raise RuntimeError("Failed to fetch XHS user info")
        external_user_id = data.get("user_id", "") or data.get("id", "")
        nickname = data.get("nickname", "")
        avatar_url = data.get("images") or data.get("imageb") or ""
        profile = {"raw": data}
    except Exception as exc:
        status = "expired"
        status_message = str(exc)
    with store.connect() as db:
        existing = db.execute(
            "select id from accounts where platform=? and sub_type=? and external_user_id=?",
            (payload.platform, payload.sub_type, external_user_id),
        ).fetchone() if external_user_id else None
        if existing:
            db.execute(
                "update accounts set nickname=?, avatar_url=?, status=?, status_message=?, profile_json=?, encrypted_cookies=?, updated_at=? where id=?",
                (nickname, avatar_url, status, status_message, json.dumps(profile, ensure_ascii=False), encode_secret(cookie_text), now_iso(), existing["id"]),
            )
            account_id = existing["id"]
        else:
            cur = db.execute(
                "insert into accounts(platform, sub_type, external_user_id, nickname, avatar_url, status, status_message, profile_json, encrypted_cookies, created_at, updated_at) values(?,?,?,?,?,?,?,?,?,?,?)",
                (payload.platform, payload.sub_type, external_user_id, nickname, avatar_url, status, status_message, json.dumps(profile, ensure_ascii=False), encode_secret(cookie_text), now_iso(), now_iso()),
            )
            account_id = cur.lastrowid
        row = db.execute("select * from accounts where id=?", (account_id,)).fetchone()
    return account_row(row)


@app.post("/api/accounts/{account_id}/check")
def check_account(account_id: int):
    row = get_account(account_id)
    cookie_text = decode_secret(row["encrypted_cookies"])
    status = "active"
    message = ""
    try:
        api = xhs_login_api()
        with direct_xhs_request_env():
            success, _, _ = api.get_user_info(cookies_to_dict(cookie_text))
        if not success:
            raise RuntimeError("Cookie is invalid or expired")
    except Exception as exc:
        status = "expired"
        message = str(exc)
    with store.connect() as db:
        db.execute("update accounts set status=?, status_message=?, updated_at=? where id=?", (status, message, now_iso(), account_id))
        updated = db.execute("select * from accounts where id=?", (account_id,)).fetchone()
    return account_row(updated)


@app.post("/api/login-sessions/qr")
def create_qr_login():
    try:
        api = xhs_login_api()
        with direct_xhs_request_env():
            cookies = api.generate_init_cookies()
            success, message, payload = api.generate_qrcode(cookies)
        if not success or not payload:
            raise RuntimeError(message)
        return {"qr_id": payload["qr_id"], "code": payload["code"], "qr_url": payload["qr_url"], "cookies": payload["cookies"]}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc))


@app.post("/api/xhs/crawl/search")
def crawl_search(payload: CrawlSearchRequest):
    account = get_account(payload.account_id) if payload.account_id else latest_pc_account()
    cookies = account_cookies(account["id"])
    api = xhs_api()
    items: list[dict[str, Any]] = []
    comments_by_note: dict[str, list[dict[str, Any]]] = {}
    try:
        with direct_xhs_request_env():
            for page in range(1, payload.pages + 1):
                success, message, raw_payload = api.search_note(query=payload.keyword, page=page, cookies_str=cookies)
                if not success:
                    raise RuntimeError(message or "XHS search failed")
                data = (raw_payload or {}).get("data") or {}
                raw_items = data.get("items") or data.get("notes") or data.get("list") or []
                for raw_item in raw_items:
                    if not isinstance(raw_item, dict) or raw_item.get("model_type") in ("rec_query", "hot_query"):
                        continue
                    note = normalize_search_item(raw_item)
                    if note.get("note_url"):
                        detail_success, _, detail_raw = api.get_note_info(url=note["note_url"], cookies_str=cookies)
                        if detail_success:
                            note = normalize_detail(detail_raw or {}, source_url=note["note_url"])
                    if payload.fetch_comments and note.get("note_url"):
                        cs, _, cr = api.get_note_all_comment(url=note["note_url"], cookies_str=cookies)
                        if cs:
                            comments_by_note[note["note_id"]] = normalize_comments(cr)
                    items.append(note)
                    if len(items) >= payload.max_notes:
                        break
                if len(items) >= payload.max_notes or not data.get("has_more", False):
                    break
                time.sleep(0.5)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    saved = save_notes(account["id"], items, comments_by_note) if payload.save_to_library else []
    return {"items": items, "saved_items": saved, "result_count": len(items), "saved_count": len(saved)}


@app.post("/api/xhs/crawl/urls")
def crawl_urls(payload: CrawlUrlsRequest):
    account = get_account(payload.account_id) if payload.account_id else latest_pc_account()
    cookies = account_cookies(account["id"])
    api = xhs_api()
    items: list[dict[str, Any]] = []
    comments_by_note: dict[str, list[dict[str, Any]]] = {}
    errors: list[dict[str, str]] = []
    with direct_xhs_request_env():
        for url in payload.urls:
            try:
                success, message, raw_payload = api.get_note_info(url=url, cookies_str=cookies)
                if not success:
                    errors.append({"url": url, "error": message or "XHS detail failed"})
                    continue
                note = normalize_detail(raw_payload or {}, source_url=url)
                if payload.fetch_comments:
                    cs, cm, cr = api.get_note_all_comment(url=url, cookies_str=cookies)
                    if cs:
                        comments_by_note[note["note_id"]] = normalize_comments(cr)
                    else:
                        errors.append({"url": url, "error": cm or "XHS comment crawl failed"})
                items.append(note)
            except Exception as exc:
                errors.append({"url": url, "error": str(exc)})
    saved = save_notes(account["id"], items, comments_by_note) if payload.save_to_library else []
    return {"items": items, "saved_items": saved, "errors": errors, "result_count": len(items), "saved_count": len(saved)}


@app.get("/api/notes")
def list_notes(q: str = "", page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)):
    where = ""
    params: list[Any] = []
    if q.strip():
        where = "where title like ? or content like ? or author_name like ? or note_id like ?"
        keyword = f"%{q.strip()}%"
        params = [keyword, keyword, keyword, keyword]
    with store.connect() as db:
        rows = db.execute(f"select * from notes {where} order by id desc", params).fetchall()
    items = [note_row(row) for row in rows]
    start = (page - 1) * page_size
    return {"items": items[start:start + page_size], "total": len(items), "page": page, "page_size": page_size}


@app.get("/api/notes/{note_id}")
def get_note(note_id: int):
    with store.connect() as db:
        row = db.execute("select * from notes where id=?", (note_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Note not found")
        assets = db.execute("select * from assets where note_id=? order by sort_order asc, id asc", (note_id,)).fetchall()
        comments = db.execute("select * from comments where note_id=? order by id asc", (note_id,)).fetchall()
        tags = db.execute("select tags.* from tags join note_tags on tags.id=note_tags.tag_id where note_tags.note_id=?", (note_id,)).fetchall()
    item = note_row(row)
    item["assets"] = [dict(asset) for asset in assets]
    item["comments"] = [dict(comment) for comment in comments]
    item["tags"] = [dict(tag) for tag in tags]
    return item


@app.get("/api/notes/{note_id}/comments")
def list_comments(note_id: int, page: int = Query(1, ge=1), page_size: int = Query(50, ge=1, le=200)):
    with store.connect() as db:
        rows = db.execute("select * from comments where note_id=? order by id asc", (note_id,)).fetchall()
    items = [dict(row) for row in rows]
    start = (page - 1) * page_size
    return {"items": items[start:start + page_size], "total": len(items), "page": page, "page_size": page_size}


@app.get("/api/tags")
def list_tags():
    with store.connect() as db:
        rows = db.execute("select * from tags order by id asc").fetchall()
    return {"items": [dict(row) for row in rows]}


@app.post("/api/notes/batch-tag")
def tag_notes(payload: BatchTagRequest):
    with store.connect() as db:
        tag_ids: list[int] = []
        for name in [name.strip() for name in payload.tag_names if name.strip()]:
            row = db.execute("select id from tags where name=?", (name,)).fetchone()
            if row:
                tag_ids.append(row["id"])
            else:
                cur = db.execute("insert into tags(name, color) values(?,?)", (name, "#111111"))
                tag_ids.append(cur.lastrowid)
        for note_id in payload.note_ids:
            db.execute("delete from note_tags where note_id=?", (note_id,))
            for tag_id in tag_ids:
                db.execute("insert or ignore into note_tags(note_id, tag_id) values(?,?)", (note_id, tag_id))
    return {"updated_count": len(payload.note_ids)}


@app.post("/api/notes/export")
def export_notes(note_ids: list[int], format: Literal["json", "csv"] = "json"):
    placeholders = ",".join("?" for _ in note_ids)
    with store.connect() as db:
        rows = db.execute(f"select * from notes where id in ({placeholders})", note_ids).fetchall() if note_ids else []
    notes = [note_row(row) for row in rows]
    filename = f"xhs-notes-{int(time.time())}.{format}"
    path = store.export_dir / filename
    if format == "csv":
        out = io.StringIO()
        writer = csv.DictWriter(out, fieldnames=["note_id", "title", "author_name", "content", "note_url"])
        writer.writeheader()
        for note in notes:
            writer.writerow({key: note.get(key, "") for key in ["note_id", "title", "author_name", "content", "note_url"]})
        path.write_text("\ufeff" + out.getvalue(), encoding="utf-8")
    else:
        path.write_text(json.dumps({"items": notes}, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"exported_count": len(notes), "file_name": filename, "file_path": str(path), "download_url": f"/api/files/exports/{filename}"}


@app.get("/api/files/exports/{filename}")
def get_export(filename: str):
    path = store.export_dir / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(path)


@app.get("/")
def root():
    return PlainTextResponse("Autopic XHS backend")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default=os.environ.get("AUTOPIC_XHS_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.environ.get("AUTOPIC_XHS_PORT", "8765")))
    parser.add_argument("--data-dir", default=os.environ.get("AUTOPIC_XHS_DATA_DIR", str(ROOT / ".xhs-data")))
    args = parser.parse_args()
    global store
    store = Store(Path(args.data_dir))
    import uvicorn

    uvicorn.run(app, host=args.host, port=args.port, log_level="info")


if __name__ != "__main__" and "store" not in globals():
    store = Store(Path(os.environ.get("AUTOPIC_XHS_DATA_DIR", str(ROOT / ".xhs-data"))))


if __name__ == "__main__":
    main()
