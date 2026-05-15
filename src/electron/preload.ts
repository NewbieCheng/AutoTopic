import { contextBridge, ipcRenderer } from 'electron';

const autopic = {
  health: () => ipcRenderer.invoke('autopic:health'),
  research: (payload: unknown) => ipcRenderer.invoke('autopic:research', payload),
  create: (payload: unknown) => ipcRenderer.invoke('autopic:create', payload),
  export: (payload: unknown) => ipcRenderer.invoke('autopic:export', payload),
  xhs: {
    health: () => ipcRenderer.invoke('autopic:xhs:health'),
    listAccounts: () => ipcRenderer.invoke('autopic:xhs:listAccounts'),
    importCookie: (payload: unknown) => ipcRenderer.invoke('autopic:xhs:importCookie', payload),
    checkAccount: (accountId: number) => ipcRenderer.invoke('autopic:xhs:checkAccount', accountId),
    startQrLogin: () => ipcRenderer.invoke('autopic:xhs:startQrLogin'),
    crawlSearch: (payload: unknown) => ipcRenderer.invoke('autopic:xhs:crawlSearch', payload),
    crawlUrls: (payload: unknown) => ipcRenderer.invoke('autopic:xhs:crawlUrls', payload),
    listNotes: (params?: Record<string, string | number | boolean | undefined>) => ipcRenderer.invoke('autopic:xhs:listNotes', params || {}),
    getNote: (noteId: number) => ipcRenderer.invoke('autopic:xhs:getNote', noteId),
    listComments: (noteId: number, params?: Record<string, string | number | boolean | undefined>) => ipcRenderer.invoke('autopic:xhs:listComments', noteId, params || {}),
    listTags: () => ipcRenderer.invoke('autopic:xhs:listTags'),
    tagNotes: (payload: unknown) => ipcRenderer.invoke('autopic:xhs:tagNotes', payload),
    exportNotes: (payload: { note_ids: number[]; format?: 'json' | 'csv' }) => ipcRenderer.invoke('autopic:xhs:exportNotes', payload)
  }
};

contextBridge.exposeInMainWorld('autopic', autopic);

export type AutopicDesktopApi = typeof autopic;
