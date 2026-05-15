import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AgentRunRequestSchema, ContentCreateRequestSchema, ExportRequestSchema } from '../shared/contracts';
import { AutopicAgent } from '../core/pipeline';
import { LocalFileStorageAdapter, resolveAutopicHome } from '../core/storage';
import { XhsClient } from '../core/xhsClient';
import { XhsServiceManager } from '../core/xhsService';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow: BrowserWindow | undefined;
let xhsService: XhsServiceManager | undefined;

function createAgent(): AutopicAgent {
  return new AutopicAgent({
    storage: new LocalFileStorageAdapter(resolveAutopicHome(app.getPath('userData')))
  });
}

const agent = createAgent();
const xhsClient = new XhsClient();

async function createWindow(): Promise<void> {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 980,
    minHeight: 680,
    title: 'No996 Autopic',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    await mainWindow.loadURL(devServerUrl);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    await mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(async () => {
  xhsService = new XhsServiceManager({
    dataDir: path.join(resolveAutopicHome(app.getPath('userData')), 'xhs-data')
  });
  try {
    await xhsService.start();
  } catch (error) {
    console.warn(error instanceof Error ? error.message : error);
  }
  registerIpcHandlers();
  await createWindow();

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  xhsService?.stop();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  xhsService?.stop();
});

function registerIpcHandlers(): void {
  ipcMain.handle('autopic:health', () => ({
    ok: true,
    home: resolveAutopicHome(app.getPath('userData'))
  }));

  ipcMain.handle('autopic:research', async (_event, payload: unknown) => {
    return agent.research(AgentRunRequestSchema.parse(payload));
  });

  ipcMain.handle('autopic:create', async (_event, payload: unknown) => {
    return agent.create(ContentCreateRequestSchema.parse(payload));
  });

  ipcMain.handle('autopic:export', async (_event, payload: unknown) => {
    return agent.export(ExportRequestSchema.parse(payload));
  });

  ipcMain.handle('autopic:xhs:health', () => xhsClient.health());
  ipcMain.handle('autopic:xhs:listAccounts', () => xhsClient.listAccounts());
  ipcMain.handle('autopic:xhs:importCookie', (_event, payload: unknown) => xhsClient.importCookie(payload));
  ipcMain.handle('autopic:xhs:checkAccount', (_event, accountId: number) => xhsClient.checkAccount(accountId));
  ipcMain.handle('autopic:xhs:deleteAccount', (_event, accountId: number) => xhsClient.deleteAccount(accountId));
  ipcMain.handle('autopic:xhs:startQrLogin', () => xhsClient.startQrLogin());
  ipcMain.handle('autopic:xhs:checkQrLogin', (_event, payload: unknown) => xhsClient.checkQrLogin(payload));
  ipcMain.handle('autopic:xhs:sendPhoneCode', (_event, payload: unknown) => xhsClient.sendPhoneCode(payload));
  ipcMain.handle('autopic:xhs:confirmPhoneLogin', (_event, payload: unknown) => xhsClient.confirmPhoneLogin(payload));
  ipcMain.handle('autopic:xhs:crawlSearch', (_event, payload: unknown) => xhsClient.crawlSearch(payload));
  ipcMain.handle('autopic:xhs:crawlUrls', (_event, payload: unknown) => xhsClient.crawlUrls(payload));
  ipcMain.handle('autopic:xhs:crawlUserNotes', (_event, payload: unknown) => xhsClient.crawlUserNotes(payload));
  ipcMain.handle('autopic:xhs:crawlHomefeed', (_event, payload: unknown) => xhsClient.crawlHomefeed(payload));
  ipcMain.handle('autopic:xhs:searchUsers', (_event, payload: unknown) => xhsClient.searchUsers(payload));
  ipcMain.handle('autopic:xhs:listNotes', (_event, params: Record<string, string | number | boolean | undefined>) => xhsClient.listNotes(params));
  ipcMain.handle('autopic:xhs:getNote', (_event, noteId: number) => xhsClient.getNote(noteId));
  ipcMain.handle('autopic:xhs:listComments', (_event, noteId: number, params: Record<string, string | number | boolean | undefined>) => xhsClient.listComments(noteId, params));
  ipcMain.handle('autopic:xhs:listTags', () => xhsClient.listTags());
  ipcMain.handle('autopic:xhs:tagNotes', (_event, payload: unknown) => xhsClient.tagNotes(payload));
  ipcMain.handle('autopic:xhs:deleteNotes', (_event, payload: { note_ids: number[] }) => xhsClient.deleteNotes(payload));
  ipcMain.handle('autopic:xhs:exportNotes', (_event, payload: { note_ids: number[]; format?: 'json' | 'csv'; export_dir?: string }) => xhsClient.exportNotes(payload));
}
