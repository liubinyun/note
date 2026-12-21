import { contextBridge, ipcRenderer } from 'electron';
import type { AppSettings, DevNoteAPI, NoteStoreData } from '../src/types/note';

const api: DevNoteAPI = {
  loadData: () => ipcRenderer.invoke('note:load-data'),
  saveData: (data: NoteStoreData) => ipcRenderer.invoke('note:save-data', data),
  setAlwaysOnTop: (flag: boolean) => ipcRenderer.invoke('window:set-always-on-top', flag),
  setOpacity: (opacity: number) => ipcRenderer.invoke('window:set-opacity', opacity),
  setLaunchAtLogin: (enabled: boolean) => ipcRenderer.invoke('app:set-launch-at-login', enabled),
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  hideToTray: () => ipcRenderer.invoke('window:hide'),
  collapseToBall: () => ipcRenderer.invoke('window:collapse-to-ball'),
  togglePanel: () => ipcRenderer.invoke('ball:toggle-panel'),
  moveBallBy: (dx: number, dy: number) => ipcRenderer.invoke('ball:move-by', dx, dy),
  snapBallToEdge: () => ipcRenderer.invoke('ball:snap-to-edge'),
  updateTodoCount: (count: number) => ipcRenderer.invoke('ball:update-todo-count', count),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  openDataDir: () => ipcRenderer.invoke('app:open-data-dir'),
  translateText: (text: string) => ipcRenderer.invoke('translate:text', text),
  openYoudao: (query?: string) => ipcRenderer.invoke('translate:open-youdao', query),
  pickYoudaoPath: () => ipcRenderer.invoke('translate:pick-youdao-path'),
  onSettingsSync: (callback: (patch: Partial<AppSettings>) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, patch: Partial<AppSettings>) => {
      callback(patch);
    };
    ipcRenderer.on('settings:sync', listener);
    return () => {
      ipcRenderer.removeListener('settings:sync', listener);
    };
  },
  onTodoCountChange: (callback: (count: number) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, count: number) => {
      callback(count);
    };
    ipcRenderer.on('ball:todo-count', listener);
    return () => {
      ipcRenderer.removeListener('ball:todo-count', listener);
    };
  },
  onPanelVisibilityChange: (callback: (visible: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, visible: boolean) => {
      callback(visible);
    };
    ipcRenderer.on('panel:visibility', listener);
    return () => {
      ipcRenderer.removeListener('panel:visibility', listener);
    };
  },
};

contextBridge.exposeInMainWorld('devNoteAPI', api);
