import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import isDev from 'electron-is-dev';
import Store from 'electron-store';
import { registerIpcHandlers, teardownIpcHandlers } from './ipcHandlers.js';
import { stopAllStreams } from './dockerService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;
let telemetryInterval;

const ICON_MAP = {
  win32: 'icon.ico',
  darwin: 'icon.icns',
  linux: 'icon.png'
};

function resolveWindowIcon() {
  const iconFile = ICON_MAP[process.platform] ?? ICON_MAP.linux;
  const devPath = path.join(__dirname, '../build/resources', iconFile);
  if (isDev && existsSync(devPath)) {
    return devPath;
  }
  const prodPath = path.join(process.resourcesPath, iconFile);
  if (existsSync(prodPath)) {
    return prodPath;
  }
  return devPath;
}

const settingsStore = new Store({
  name: 'drm-settings',
  defaults: {
    telemetryEnabled: false
  }
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.focus();
  }
});

function startTelemetryStub() {
  if (telemetryInterval) {
    clearInterval(telemetryInterval);
  }
  if (!settingsStore.get('telemetryEnabled')) {
    return;
  }
  telemetryInterval = setInterval(() => {
    const windowCount = BrowserWindow.getAllWindows().length;
    if (process.env.NODE_ENV !== 'production') {
      console.info('[telemetry] window-count', windowCount);
    }
  }, 60_000);
}

async function createMainWindow() {
  console.log('[main] Creating main window...');
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    backgroundColor: '#0f172a',
    show: false,
    icon: resolveWindowIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: isDev
    }
  });

  mainWindow.once('ready-to-show', () => {
    console.log('[main] Window ready to show');
    mainWindow?.show();
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL ?? 'http://localhost:5173';
  if (isDev) {
    console.log('[main] Loading dev server URL:', devServerUrl);
    await mainWindow.loadURL(devServerUrl);
    if (process.argv.includes('--devtools')) {
      mainWindow.webContents.openDevTools({ mode: 'detach' });
    }
  } else {
    const indexPath = path.join(__dirname, '../renderer/dist/index.html');
    console.log('[main] Loading production build from:', indexPath);
    await mainWindow.loadFile(indexPath);
  }

  mainWindow.on('closed', () => {
    console.log('[main] Main window closed');
    mainWindow = null;
  });

  console.log('[main] Main window created successfully');
}

app.whenReady().then(async () => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.example.drmdesktop');
  }

  console.log('[main] Registering IPC handlers BEFORE window creation...');
  registerIpcHandlers({
    ipcMain,
    getWebContents: (id) => BrowserWindow.fromId(id),
    getAllWebContents: () => BrowserWindow.getAllWindows().map((win) => win.webContents)
  });
  console.log('[main] IPC handlers registered successfully');

  await createMainWindow();
  startTelemetryStub();

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
    }
  });
});

app.on('before-quit', () => {
  stopAllStreams();
  teardownIpcHandlers();
  if (telemetryInterval) {
    clearInterval(telemetryInterval);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

process.on('uncaughtException', (error) => {
  console.error('Unhandled exception in main process', error);
});

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection in main process', reason);
});
