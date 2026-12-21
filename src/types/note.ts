export type TaskPriority = 'urgent' | 'high' | 'normal' | 'low';

export type ThemeId = 'pure' | 'midnight' | 'paper' | 'mint' | 'lavender';

export interface TaskItem {
  id: string;
  title: string;
  note: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
  /** 任务归属日期，格式 YYYY-MM-DD */
  date: string;
  /** 若由历史未完成任务顺延而来，记录原始日期 */
  rolledFrom?: string;
  priority: TaskPriority;
  tags: string[];
  order: number;
}

export interface AppSettings {
  theme: ThemeId;
  opacity: number;
  alwaysOnTop: boolean;
  autoRollover: boolean;
  launchAtLogin: boolean;
  shortcut: string;
  youdaoPath?: string;
}

export interface TranslateResult {
  ok: boolean;
  result: string;
  direction?: 'zh2en' | 'en2zh';
  source?: string;
  error?: string;
}

export interface WindowBounds {
  x?: number;
  y?: number;
  width: number;
  height: number;
}

export interface BallPosition {
  x: number;
  y: number;
}

export interface NoteStoreData {
  version: number;
  tasks: TaskItem[];
  settings: AppSettings;
  windowBounds?: WindowBounds;
  ballPosition?: BallPosition;
  lastRolloverDate?: string;
}

export interface DevNoteAPI {
  loadData: () => Promise<NoteStoreData>;
  saveData: (data: NoteStoreData) => Promise<boolean>;
  setAlwaysOnTop: (flag: boolean) => Promise<boolean>;
  setOpacity: (opacity: number) => Promise<void>;
  setLaunchAtLogin: (enabled: boolean) => Promise<boolean>;
  minimizeWindow: () => Promise<void>;
  hideToTray: () => Promise<void>;
  collapseToBall: () => Promise<void>;
  togglePanel: () => Promise<void>;
  moveBallBy: (dx: number, dy: number) => Promise<void>;
  snapBallToEdge: () => Promise<void>;
  updateTodoCount: (count: number) => Promise<void>;
  quitApp: () => Promise<void>;
  openDataDir: () => Promise<void>;
  translateText: (text: string) => Promise<TranslateResult>;
  openYoudao: (query?: string) => Promise<{ ok: boolean; path?: string; error?: string }>;
  pickYoudaoPath: () => Promise<string | null>;
  onSettingsSync: (
    callback: (patch: Partial<AppSettings>) => void
  ) => () => void;
  onTodoCountChange: (callback: (count: number) => void) => () => void;
  onPanelVisibilityChange: (callback: (visible: boolean) => void) => () => void;
}

declare global {
  interface Window {
    devNoteAPI?: DevNoteAPI;
  }
}
