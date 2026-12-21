export type TaskPriority = 'urgent' | 'high' | 'normal' | 'low';

export type ThemeId = 'midnight' | 'paper' | 'mint' | 'lavender';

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
}

export interface WindowBounds {
  x?: number;
  y?: number;
  width: number;
  height: number;
}

export interface NoteStoreData {
  version: number;
  tasks: TaskItem[];
  settings: AppSettings;
  windowBounds?: WindowBounds;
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
  quitApp: () => Promise<void>;
  openDataDir: () => Promise<void>;
  onSettingsSync: (
    callback: (patch: Partial<AppSettings>) => void
  ) => () => void;
}

declare global {
  interface Window {
    devNoteAPI?: DevNoteAPI;
  }
}
