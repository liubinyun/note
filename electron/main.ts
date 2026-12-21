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
import type { AppSettings, BallPosition, NoteStoreData, WindowBounds } from '../src/types/note';

const BALL_SIZE = 72;
const EDGE_MARGIN = 12;

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'midnight',
  opacity: 0.96,
  alwaysOnTop: true,
  autoRollover: true,
  launchAtLogin: false,
  shortcut: 'Alt+N',
};

const DEFAULT_BOUNDS: WindowBounds = {
  width: 400,
  height: 620,
};

let panelWindow: BrowserWindow | null = null;
let ballWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let currentTodoCount = 0;

let currentStore: NoteStoreData = {
  version: 1,
  tasks: [],
  settings: { ...DEFAULT_SETTINGS },
  windowBounds: { ...DEFAULT_BOUNDS },
};

function getDataFilePath(): string {
  return path.join(app.getPath('userData'), 'devnote-data.json');
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeTodayTodoCount(store: NoteStoreData): number {
  const today = getTodayKey();
  return store.tasks.filter((t) => !t.completed && t.date <= today).length;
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
        ballPosition: parsed.ballPosition,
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
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#6366f1"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
    </defs>
    <circle cx="16" cy="16" r="14" fill="url(#g)"/>
    <path d="M10 16.5L14.2 20.8L22.5 11.8" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  return nativeImage.createFromDataURL(dataUrl).resize({ width: 16, height: 16 });
}

function getDefaultBallPosition(): BallPosition {
  const workArea = screen.getPrimaryDisplay().workArea;
  return {
    x: workArea.x + workArea.width - BALL_SIZE - EDGE_MARGIN,
    y: workArea.y + Math.round(workArea.height * 0.72),
  };
}

function clampBallPosition(pos: BallPosition): BallPosition {
  const display = screen.getDisplayNearestPoint({
    x: pos.x + BALL_SIZE / 2,
    y: pos.y + BALL_SIZE / 2,
  });
  const wa = display.workArea;
  return {
    x: Math.min(Math.max(pos.x, wa.x + 4), wa.x + wa.width - BALL_SIZE - 4),
    y: Math.min(Math.max(pos.y, wa.y + 8), wa.y + wa.height - BALL_SIZE - 8),
  };
}

function notifyPanelVisibility(visible: boolean): void {
  if (ballWindow && !ballWindow.isDestroyed()) {
    ballWindow.webContents.send('panel:visibility', visible);
  }
}

function positionPanelNearBall(): void {
  if (!panelWindow || !ballWindow) return;
  const ballBounds = ballWindow.getBounds();
  const panelBounds = panelWindow.getBounds();
  const display = screen.getDisplayNearestPoint({
    x: ballBounds.x + BALL_SIZE / 2,
    y: ballBounds.y + BALL_SIZE / 2,
  });
  const wa = display.workArea;
  const gap = 10;

  // 球在屏幕右半边时，面板在球左侧展开；否则在右侧展开
  const ballCenterX = ballBounds.x + BALL_SIZE / 2;
  const isRightSide = ballCenterX >= wa.x + wa.width / 2;

  let targetX = isRightSide
    ? ballBounds.x - panelBounds.width - gap
    : ballBounds.x + BALL_SIZE + gap;

  // 垂直方向尽量让面板底部与球对齐，超出则贴边回弹
  let targetY = ballBounds.y + BALL_SIZE - panelBounds.height;

  targetX = Math.min(Math.max(targetX, wa.x + 12), wa.x + wa.width - panelBounds.width - 12);
  targetY = Math.min(Math.max(targetY, wa.y + 12), wa.y + wa.height - panelBounds.height - 12);

  panelWindow.setPosition(Math.round(targetX), Math.round(targetY), false);
}

function showPanel(): void {
  if (!panelWindow) return;
  positionPanelNearBall();
  if (panelWindow.isMinimized()) {
    panelWindow.restore();
  }
  panelWindow.show();
  panelWindow.moveTop();
  panelWindow.focus();
  notifyPanelVisibility(true);
}

function hidePanel(): void {
  if (!panelWindow) return;
  panelWindow.hide();
  notifyPanelVisibility(false);
}

function togglePanel(): void {
  if (!panelWindow) return;
  if (panelWindow.isVisible() && !panelWindow.isMinimized()) {
    hidePanel();
  } else {
    showPanel();
  }
}

function updateTrayMenu(): void {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    {
      label: '展开 / 收起每日便签 (Alt+N)',
      click: () => togglePanel(),
    },
    {
      label: '显示悬浮球',
      click: () => {
        if (ballWindow && !ballWindow.isDestroyed()) {
          ballWindow.show();
          ballWindow.setAlwaysOnTop(true, 'screen-saver');
        }
      },
    },
    { type: 'separator' },
    {
      label: '便签面板置顶',
      type: 'checkbox',
      checked: currentStore.settings.alwaysOnTop,
      click: (item) => {
        const next = item.checked;
        currentStore.settings.alwaysOnTop = next;
        panelWindow?.setAlwaysOnTop(next, 'floating');
        writeStoreToDisk(currentStore);
        panelWindow?.webContents.send('settings:sync', { alwaysOnTop: next });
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
        panelWindow?.webContents.send('settings:sync', { launchAtLogin: next });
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

function createBallWindow(): void {
  const initialPos = clampBallPosition(currentStore.ballPosition ?? getDefaultBallPosition());

  ballWindow = new BrowserWindow({
    title: 'DevNote 悬浮球',
    width: BALL_SIZE,
    height: BALL_SIZE,
    x: initialPos.x,
    y: initialPos.y,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  ballWindow.setAlwaysOnTop(true, 'screen-saver');
  ballWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    ballWindow.loadURL(`${devServerUrl}#ball`);
  } else {
    ballWindow.loadFile(path.join(__dirname, '../dist/index.html'), { hash: 'ball' });
  }

  const revealBall = () => {
    if (!ballWindow || ballWindow.isDestroyed()) return;
    ballWindow.showInactive();
    ballWindow.setAlwaysOnTop(true, 'screen-saver');
    ballWindow.webContents.send('ball:todo-count', currentTodoCount);
  };

  ballWindow.once('ready-to-show', revealBall);
  ballWindow.webContents.once('did-finish-load', revealBall);

  ballWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      ballWindow?.hide();
    }
  });
}

function createPanelWindow(): void {
  const bounds = currentStore.windowBounds ?? DEFAULT_BOUNDS;
  const winWidth = Math.max(350, bounds.width || DEFAULT_BOUNDS.width);
  const winHeight = Math.max(480, bounds.height || DEFAULT_BOUNDS.height);

  panelWindow = new BrowserWindow({
    title: 'DevNote · 每日任务便签',
    width: winWidth,
    height: winHeight,
    minWidth: 350,
    minHeight: 480,
    show: false,
    frame: false,
    transparent: true,
    hasShadow: true,
    resizable: true,
    skipTaskbar: true,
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

  if (currentStore.settings.alwaysOnTop) {
    panelWindow.setAlwaysOnTop(true, 'floating');
  }

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    panelWindow.loadURL(devServerUrl);
  } else {
    panelWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  let saveBoundsTimer: NodeJS.Timeout | null = null;
  const persistBounds = () => {
    if (!panelWindow || panelWindow.isMinimized()) return;
    if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
    saveBoundsTimer = setTimeout(() => {
      if (!panelWindow || panelWindow.isDestroyed()) return;
      const b = panelWindow.getBounds();
      currentStore.windowBounds = {
        x: b.x,
        y: b.y,
        width: b.width,
        height: b.height,
      };
      writeStoreToDisk(currentStore);
    }, 350);
  };

  panelWindow.on('resize', persistBounds);
  panelWindow.on('move', persistBounds);

  panelWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      hidePanel();
    }
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('note:load-data', () => {
    currentStore = readStoreFromDisk();
    currentTodoCount = computeTodayTodoCount(currentStore);
    return currentStore;
  });

  ipcMain.handle('note:save-data', (_event, data: NoteStoreData) => {
    const merged: NoteStoreData = {
      ...data,
      windowBounds: currentStore.windowBounds ?? data.windowBounds,
      ballPosition: currentStore.ballPosition ?? data.ballPosition,
    };
    const ok = writeStoreToDisk(merged);
    currentTodoCount = computeTodayTodoCount(merged);
    if (ballWindow && !ballWindow.isDestroyed()) {
      ballWindow.webContents.send('ball:todo-count', currentTodoCount);
    }
    updateTrayMenu();
    return ok;
  });

  ipcMain.handle('window:set-always-on-top', (_event, flag: boolean) => {
    currentStore.settings.alwaysOnTop = flag;
    panelWindow?.setAlwaysOnTop(flag, 'floating');
    updateTrayMenu();
    return flag;
  });

  ipcMain.handle('window:set-opacity', (_event, opacity: number) => {
    const clamped = Math.min(1, Math.max(0.5, opacity));
    currentStore.settings.opacity = clamped;
    panelWindow?.setOpacity(clamped);
  });

  ipcMain.handle('app:set-launch-at-login', (_event, enabled: boolean) => {
    currentStore.settings.launchAtLogin = enabled;
    app.setLoginItemSettings({ openAtLogin: enabled });
    updateTrayMenu();
    return enabled;
  });

  ipcMain.handle('window:minimize', () => {
    hidePanel();
  });

  ipcMain.handle('window:hide', () => {
    hidePanel();
  });

  ipcMain.handle('window:collapse-to-ball', () => {
    hidePanel();
  });

  ipcMain.handle('ball:toggle-panel', () => {
    togglePanel();
  });

  ipcMain.handle('ball:move-by', (_event, dx: number, dy: number) => {
    if (!ballWindow || ballWindow.isDestroyed()) return;
    const [x, y] = ballWindow.getPosition();
    const next = clampBallPosition({
      x: Math.round(x + dx),
      y: Math.round(y + dy),
    });
    ballWindow.setPosition(next.x, next.y, false);
  });

  ipcMain.handle('ball:snap-to-edge', () => {
    if (!ballWindow || ballWindow.isDestroyed()) return;
    const [x, y] = ballWindow.getPosition();
    const display = screen.getDisplayNearestPoint({
      x: x + BALL_SIZE / 2,
      y: y + BALL_SIZE / 2,
    });
    const wa = display.workArea;
    const snapRight = x + BALL_SIZE / 2 >= wa.x + wa.width / 2;
    const snappedX = snapRight ? wa.x + wa.width - BALL_SIZE - EDGE_MARGIN : wa.x + EDGE_MARGIN;
    const snappedY = Math.min(Math.max(y, wa.y + 12), wa.y + wa.height - BALL_SIZE - 12);

    ballWindow.setPosition(Math.round(snappedX), Math.round(snappedY), false);
    currentStore.ballPosition = { x: Math.round(snappedX), y: Math.round(snappedY) };
    writeStoreToDisk(currentStore);

    // 如果面板此时正好展开，同步重新贴靠到球旁
    if (panelWindow && panelWindow.isVisible()) {
      positionPanelNearBall();
    }
  });

  ipcMain.handle('ball:update-todo-count', (_event, count: number) => {
    currentTodoCount = count;
    if (ballWindow && !ballWindow.isDestroyed()) {
      ballWindow.webContents.send('ball:todo-count', count);
    }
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
    if (ballWindow && !ballWindow.isDestroyed()) {
      ballWindow.showInactive();
      ballWindow.setAlwaysOnTop(true, 'screen-saver');
    }
    showPanel();
  });

  app.whenReady().then(() => {
    currentStore = readStoreFromDisk();
    currentTodoCount = computeTodayTodoCount(currentStore);

    registerIpcHandlers();
    createBallWindow();
    createPanelWindow();

    tray = new Tray(createTrayIcon());
    tray.setToolTip('DevNote · 每日任务便签 (Alt+N)');
    tray.on('click', () => togglePanel());
    updateTrayMenu();

    try {
      globalShortcut.register('Alt+N', () => togglePanel());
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
