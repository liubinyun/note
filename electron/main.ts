import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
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
import type {
  AppSettings,
  BallPosition,
  NoteStoreData,
  TranslateResult,
  WindowBounds,
} from '../src/types/note';

const BALL_SIZE = 72;
const EDGE_MARGIN = 12;

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'pure',
  opacity: 0.98,
  alwaysOnTop: true,
  autoRollover: true,
  launchAtLogin: false,
  shortcut: 'Alt+N',
  youdaoPath: 'C:\\Users\\Public\\Desktop\\网易有道翻译.lnk',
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

function logDebug(msg: string): void {
  try {
    const logPath = path.join(app.getPath('userData'), 'debug.log');
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${msg}\n`, 'utf-8');
  } catch {
    // ignore
  }
}

function createTrayIcon(): Electron.NativeImage {
  const iconPath = path.join(__dirname, '../build/icon.png');
  if (fs.existsSync(iconPath)) {
    const img = nativeImage.createFromPath(iconPath);
    if (!img.isEmpty()) {
      return img.resize({ width: 16, height: 16 });
    }
  }
  // 兜底：16x16 BGRA 像素缓冲区绘制蓝紫圆球图标
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  const cx = 7.5;
  const cy = 7.5;
  const r = 7.2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= r) {
        const t = (x + y) / (size * 2);
        const red = Math.round(99 * (1 - t) + 56 * t);
        const green = Math.round(102 * (1 - t) + 189 * t);
        const blue = Math.round(241 * (1 - t) + 248 * t);
        const isCheck =
          (x === 4 && y === 8) ||
          (x === 5 && y === 9) ||
          (x === 6 && y === 10) ||
          (x === 7 && y === 9) ||
          (x === 8 && y === 8) ||
          (x === 9 && y === 7) ||
          (x === 10 && y === 6) ||
          (x === 11 && y === 5);
        buf[idx] = isCheck ? 255 : blue;
        buf[idx + 1] = isCheck ? 255 : green;
        buf[idx + 2] = isCheck ? 255 : red;
        buf[idx + 3] = 255;
      } else {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
      }
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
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

function resolveYoudaoPath(): string | null {
  const candidates: string[] = [];
  if (currentStore.settings.youdaoPath) {
    candidates.push(currentStore.settings.youdaoPath);
  }
  candidates.push(
    'C:\\Users\\Public\\Desktop\\网易有道翻译.lnk',
    'D:\\LenovoSoftstore\\Install\\wangyiweidaofanyi\\YoudaoDict.exe',
    path.join(app.getPath('desktop'), '网易有道翻译.lnk'),
    path.join(app.getPath('desktop'), '网易有道词典.lnk')
  );

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

async function openYoudaoApp(
  query?: string
): Promise<{ ok: boolean; path?: string; error?: string }> {
  if (query && query.trim()) {
    clipboard.writeText(query.trim());
  }
  const target = resolveYoudaoPath();
  if (!target) {
    return { ok: false, error: '未找到有道快捷方式，请在设置中选择有道程序或快捷方式' };
  }
  const errMsg = await shell.openPath(target);
  if (errMsg) {
    return { ok: false, path: target, error: errMsg };
  }
  return { ok: true, path: target };
}

async function translateTextInMain(raw: string): Promise<TranslateResult> {
  const text = raw.trim();
  if (!text) {
    return { ok: false, result: '', error: '请输入需要翻译的内容' };
  }
  const hasChinese = /[\u4e00-\u9fa5]/.test(text);
  const direction: 'zh2en' | 'en2zh' = hasChinese ? 'zh2en' : 'en2zh';
  const sourceLang = hasChinese ? 'zh-CN' : 'en';
  const targetLang = hasChinese ? 'en' : 'zh-CN';

  // 1) 优先有道词典联想接口（单词/短语极快，国内直连稳定）
  if (!text.includes('\n') && text.length <= 45) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const url = `https://dict.youdao.com/suggest?num=2&ver=3.0&doctype=json&cache=false&le=en&q=${encodeURIComponent(
        text
      )}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as {
          data?: { entries?: Array<{ entry?: string; explain?: string }> };
        };
        const entries = json.data?.entries ?? [];
        const exact =
          entries.find((e) => e.entry?.toLowerCase() === text.toLowerCase()) ?? entries[0];
        if (exact?.explain && entries.length > 0 && text.split(/\s+/).length <= 3) {
          return {
            ok: true,
            result: exact.explain,
            direction,
            source: '有道词典',
          };
        }
      }
    } catch {
      // 自动降级到整句翻译
    }
  }

  // 2) 整句翻译：MyMemory 免费接口（国内直连稳定）
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const langPair = hasChinese ? 'zh-CN|en' : 'en|zh-CN';
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      text
    )}&langpair=${encodeURIComponent(langPair)}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        responseData?: { translatedText?: string };
      };
      const translated = json.responseData?.translatedText?.trim();
      if (translated) {
        return {
          ok: true,
          result: translated,
          direction,
          source: '在线翻译',
        };
      }
    }
  } catch {
    // 尝试备用路线
  }

  // 3) 备用：Google Translate 免 Key 接口
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(
      text
    )}`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as unknown[];
      const segments = Array.isArray(json[0]) ? (json[0] as Array<[string]>) : [];
      const merged = segments.map((s) => s[0]).join('').trim();
      if (merged) {
        return {
          ok: true,
          result: merged,
          direction,
          source: 'Google 翻译',
        };
      }
    }
  } catch {
    // ignore
  }

  return {
    ok: false,
    result: '',
    direction,
    error: '在线翻译超时，可点击右上角「打开有道」直接用本地客户端翻译',
  };
}

function updateTrayMenu(): void {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    {
      label: '展开 / 收起每日便签 (Alt+N)',
      click: () => togglePanel(),
    },
    {
      label: '打开网易有道翻译',
      click: () => {
        void openYoudaoApp();
      },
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
  logDebug(`createBallWindow initialPos=${JSON.stringify(initialPos)}`);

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
    show: true,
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

  ballWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    logDebug(`ball did-fail-load code=${code} desc=${desc} url=${url}`);
  });
  ballWindow.webContents.on('console-message', (_e, level, msg) => {
    logDebug(`ball console[${level}]: ${msg}`);
  });

  const revealBall = () => {
    if (!ballWindow || ballWindow.isDestroyed()) return;
    ballWindow.show();
    ballWindow.setAlwaysOnTop(true, 'screen-saver');
    ballWindow.moveTop();
    ballWindow.webContents.send('ball:todo-count', currentTodoCount);
    logDebug(
      `ball revealed visible=${ballWindow.isVisible()} bounds=${JSON.stringify(
        ballWindow.getBounds()
      )} url=${ballWindow.webContents.getURL()}`
    );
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

  ipcMain.handle('translate:text', (_event, text: string) => {
    return translateTextInMain(text);
  });

  ipcMain.handle('translate:open-youdao', (_event, query?: string) => {
    return openYoudaoApp(query);
  });

  ipcMain.handle('translate:pick-youdao-path', async () => {
    const res = await dialog.showOpenDialog({
      title: '选择网易有道翻译快捷方式或可执行文件',
      properties: ['openFile'],
      filters: [{ name: '快捷方式或程序', extensions: ['lnk', 'exe'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const chosen = res.filePaths[0];
    currentStore.settings.youdaoPath = chosen;
    writeStoreToDisk(currentStore);
    return chosen;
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
