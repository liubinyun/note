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
  quitApp: () => ipcRenderer.invoke('app:quit'),
  openDataDir: () => ipcRenderer.invoke('app:open-data-dir'),
  onSettingsSync: (callback: (patch: Partial<AppSettings>) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, patch: Partial<AppSettings>) => {
      callback(patch);
    };
    ipcRenderer.on('settings:sync', listener);
    return () => {
      ipcRenderer.removeListener('settings:sync', listener);
    };
  },
};

contextBridge.exposeInMainWorld('devNoteAPI', api);
