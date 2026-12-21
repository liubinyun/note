import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  shell,
  Tray,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { AppSettings, NoteStoreData, WindowBounds } from '../src/types/note';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'midnight',
  opacity: 0.96,
  alwaysOnTop: false,
  autoRollover: true,
  launchAtLogin: false,
  shortcut: 'Alt+N',
};

const DEFAULT_BOUNDS: WindowBounds = {
  width: 410,
  height: 660,
};

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let currentStore: NoteStoreData = {
  version: 1,
  tasks: [],
  settings: { ...DEFAULT_SETTINGS },
  windowBounds: { ...DEFAULT_BOUNDS },
};

function getDataFilePath(): string {
  return path.join(app.getPath('userData'), 'devnote-data.json');
}

function readStoreFromDisk(): NoteStoreData {
  const filePath = getDataFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<NoteStoreData>;
      return {
        version: parsed.version ?? 1,
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        settings: {
          ...DEFAULT_SETTINGS,
          ...(parsed.settings ?? {}),
        },
        windowBounds: {
          ...DEFAULT_BOUNDS,
          ...(parsed.windowBounds ?? {}),
        },
        lastRolloverDate: parsed.lastRolloverDate,
      };
    }
  } catch (err) {
    console.error('[DevNote] 读取数据失败，使用默认配置:', err);
  }
  return {
    version: 1,
    tasks: [],
    settings: { ...DEFAULT_SETTINGS },
    windowBounds: { ...DEFAULT_BOUNDS },
  };
}

function writeStoreToDisk(data: NoteStoreData): boolean {
  const filePath = getDataFilePath();
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    currentStore = data;
    return true;
  } catch (err) {
    console.error('[DevNote] 写入数据失败:', err);
    return false;
  }
}

function createTrayIcon(): Electron.NativeImage {
  // 使用内嵌 16x16 PNG / SVG 生成托盘图标，避免外部图标资源缺失
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#6366f1"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#g)"/>
    <path d="M9 16.5L13.8 21L23 11.5" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  return nativeImage.createFromDataURL(dataUrl).resize({ width: 16, height: 16 });
}

function toggleWindowVisibility(): void {
  if (!mainWindow) return;
  if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
    mainWindow.hide();
  } else {
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.show();
    mainWindow.focus();
  }
}

function updateTrayMenu(): void {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    {
      label: '显示 / 隐藏便签 (Alt+N)',
      click: () => toggleWindowVisibility(),
    },
    { type: 'separator' },
    {
      label: '窗口置顶',
      type: 'checkbox',
      checked: currentStore.settings.alwaysOnTop,
      click: (item) => {
        const next = item.checked;
        currentStore.settings.alwaysOnTop = next;
        mainWindow?.setAlwaysOnTop(next, 'floating');
        writeStoreToDisk(currentStore);
        mainWindow?.webContents.send('settings:sync', { alwaysOnTop: next });
      },
    },
    {
      label: '开机自启',
      type: 'checkbox',
      checked: currentStore.settings.launchAtLogin,
      click: (item) => {
        const next = item.checked;
        currentStore.settings.launchAtLogin = next;
        app.setLoginItemSettings({ openAtLogin: next });
        writeStoreToDisk(currentStore);
        mainWindow?.webContents.send('settings:sync', { launchAtLogin: next });
      },
    },
    {
      label: '打开数据目录',
      click: () => {
        shell.openPath(app.getPath('userData'));
      },
    },
    { type: 'separator' },
    {
      label: '退出 DevNote',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

function createWindow(): void {
  currentStore = readStoreFromDisk();
  const bounds = currentStore.windowBounds ?? DEFAULT_BOUNDS;
  const winWidth = Math.max(350, bounds.width || DEFAULT_BOUNDS.width);
  const winHeight = Math.max(480, bounds.height || DEFAULT_BOUNDS.height);

  // 首次启动时默认定位在主屏右上角，符合桌面便签习惯
  const workArea = screen.getPrimaryDisplay().workArea;
  const defaultX = Math.max(workArea.x + 24, workArea.x + workArea.width - winWidth - 36);
  const defaultY = workArea.y + 36;

  mainWindow = new BrowserWindow({
    title: 'DevNote · 每日任务便签',
    width: winWidth,
    height: winHeight,
    x: typeof bounds.x === 'number' ? bounds.x : defaultX,
    y: typeof bounds.y === 'number' ? bounds.y : defaultY,
    minWidth: 350,
    minHeight: 480,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: true,
    resizable: true,
    alwaysOnTop: currentStore.settings.alwaysOnTop,
    opacity: Math.min(1, Math.max(0.5, currentStore.settings.opacity)),
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const revealWindow = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.show();
    mainWindow.moveTop();
    mainWindow.focus();
  };

  mainWindow.once('ready-to-show', revealWindow);
  mainWindow.webContents.once('did-finish-load', revealWindow);

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  let saveBoundsTimer: NodeJS.Timeout | null = null;
  const persistBounds = () => {
    if (!mainWindow || mainWindow.isMinimized()) return;
    if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
    saveBoundsTimer = setTimeout(() => {
      if (!mainWindow) return;
      const b = mainWindow.getBounds();
      currentStore.windowBounds = {
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
      };
      writeStoreToDisk(currentStore);
    }, 350);
  };

  mainWindow.on('move', persistBounds);
  mainWindow.on('resize', persistBounds);

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('note:load-data', () => {
    currentStore = readStoreFromDisk();
    return currentStore;
  });

  ipcMain.handle('note:save-data', (_event, data: NoteStoreData) => {
    const merged: NoteStoreData = {
      ...data,
      windowBounds: currentStore.windowBounds ?? data.windowBounds,
    };
    const ok = writeStoreToDisk(merged);
    updateTrayMenu();
    return ok;
  });

  ipcMain.handle('window:set-always-on-top', (_event, flag: boolean) => {
    currentStore.settings.alwaysOnTop = flag;
    mainWindow?.setAlwaysOnTop(flag, 'floating');
    updateTrayMenu();
    return flag;
  });

  ipcMain.handle('window:set-opacity', (_event, opacity: number) => {
    const clamped = Math.min(1, Math.max(0.5, opacity));
    currentStore.settings.opacity = clamped;
    mainWindow?.setOpacity(clamped);
  });

  ipcMain.handle('app:set-launch-at-login', (_event, enabled: boolean) => {
    currentStore.settings.launchAtLogin = enabled;
    app.setLoginItemSettings({ openAtLogin: enabled });
    updateTrayMenu();
    return enabled;
  });

  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('window:hide', () => {
    mainWindow?.hide();
  });

  ipcMain.handle('app:quit', () => {
    isQuitting = true;
    app.quit();
  });

  ipcMain.handle('app:open-data-dir', () => {
    shell.openPath(app.getPath('userData'));
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    registerIpcHandlers();
    createWindow();

    tray = new Tray(createTrayIcon());
    tray.setToolTip('DevNote · 每日任务便签 (Alt+N)');
    tray.on('click', () => toggleWindowVisibility());
    updateTrayMenu();

    try {
      globalShortcut.register('Alt+N', () => toggleWindowVisibility());
    } catch (err) {
      console.warn('[DevNote] 注册全局快捷键 Alt+N 失败:', err);
    }
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && isQuitting) {
      app.quit();
    }
  });
}
