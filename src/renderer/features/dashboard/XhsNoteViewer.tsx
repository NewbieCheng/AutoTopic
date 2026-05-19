// @ts-nocheck
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../components/ui/Icon';

const xhsImageSrc = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (!/xhscdn\.com|xiaohongshu\.com/.test(url)) return url;
  return `http://127.0.0.1:8765/api/xhs/image?url=${encodeURIComponent(url)}`;
};

const commentCount = (note) => note.comment_count ?? (Array.isArray(note.comments) ? note.comments.length : note.comments || 0);

export const XhsNoteViewer = ({ note, isDark, isEnglish, onClose }) => {
  const images = (note.image_urls || []).filter(Boolean);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeImage = images[activeIndex] || note.cover_url || '';

  const move = (step) => {
    if (!images.length) return;
    setActiveIndex((current) => (current + step + images.length) % images.length);
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <section
        className={`grid h-[min(80vh,760px)] w-[min(60vw,980px)] min-w-[720px] overflow-hidden rounded-2xl shadow-2xl lg:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)] max-lg:h-[88vh] max-lg:w-[92vw] max-lg:min-w-0 max-lg:grid-cols-1 ${isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-white text-zinc-900'}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative flex min-h-0 items-center justify-center bg-black">
          {activeImage ? (
            <img src={xhsImageSrc(activeImage)} alt={note.title || ''} className="h-full w-full object-contain" />
          ) : (
            <span className="text-sm text-zinc-500">暂无图片</span>
          )}
          {images.length > 1 && (
            <>
              <button onClick={() => move(-1)} className="absolute left-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-900 shadow hover:bg-white">
                <Icon name="chevronLeft" className="h-5 w-5" />
              </button>
              <button onClick={() => move(1)} className="absolute right-4 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-900 shadow hover:bg-white">
                <Icon name="chevronRight" className="h-5 w-5" />
              </button>
              <span className="absolute right-4 top-4 rounded-full bg-black/55 px-3 py-1 text-sm font-semibold text-white">{activeIndex + 1}/{images.length}</span>
              <div className="absolute inset-x-0 bottom-0 flex gap-2 overflow-x-auto bg-gradient-to-t from-black/70 to-transparent p-4">
                {images.map((url, index) => (
                  <button key={`${url}-${index}`} onClick={() => setActiveIndex(index)} className={`h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 ${activeIndex === index ? 'border-white' : 'border-transparent opacity-75 hover:opacity-100'}`}>
                    <img src={xhsImageSrc(url)} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <aside className="min-h-0 overflow-y-auto">
          <div className={`sticky top-0 z-10 flex items-center justify-between gap-4 border-b px-6 py-5 backdrop-blur ${isDark ? 'border-white/10 bg-zinc-950/90' : 'border-zinc-200 bg-white/90'}`}>
            <div className="min-w-0">
              <h3 className="truncate text-xl font-semibold">{note.title || note.note_id}</h3>
              <p className="mt-1 truncate text-xs text-zinc-500">{note.author_name || '-'} · {note.note_id}</p>
            </div>
            <button
              onClick={onClose}
              className={`shrink-0 rounded-lg border p-2 ${isDark ? 'border-white/10 text-zinc-200 hover:bg-white/10' : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'}`}
              title={isEnglish ? 'Close' : '关闭'}
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-5 p-6">
            <div className="space-y-2 text-sm leading-6">
              <p><span className="text-zinc-500">作者：</span>{note.author_name || '-'}</p>
              <p><span className="text-zinc-500">互动：</span>赞 {note.likes || 0} · 藏 {note.collects || 0} · 评 {commentCount(note)}</p>
              <p className="break-all"><span className="text-zinc-500">作品链接：</span>{note.note_url ? <a className="text-rose-600 hover:underline" href={note.note_url} target="_blank" rel="noreferrer">{note.note_url}</a> : '-'}</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold">{isEnglish ? 'Content' : '正文'}</h4>
              <p className={`mt-3 whitespace-pre-wrap text-sm leading-7 ${isDark ? 'text-zinc-300' : 'text-zinc-700'}`}>{note.content || 'No content'}</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold">{isEnglish ? 'Comments' : '评论'}</h4>
              <div className="mt-3 space-y-2">
                {(Array.isArray(note.comments) ? note.comments : []).slice(0, 120).map((comment) => (
                  <div key={comment.id || comment.comment_id} className={`rounded-lg border p-3 text-sm ${isDark ? 'border-white/10 bg-black/20' : 'border-zinc-200 bg-zinc-50'}`}>
                    <div className="text-xs font-medium text-zinc-500">{comment.user_name || 'User'} · {comment.like_count || 0} likes</div>
                    <div className={isDark ? 'text-zinc-300' : 'text-zinc-700'}>{comment.content}</div>
                  </div>
                ))}
                {!(Array.isArray(note.comments) && note.comments.length) && <span className="text-sm text-zinc-500">{isEnglish ? 'No comments saved.' : '暂无评论。'}</span>}
              </div>
            </div>
          </div>
        </aside>
      </section>
    </div>,
    document.body
  );
};

export const getXhsImageSrc = xhsImageSrc;
export const getXhsCommentCount = commentCount;
