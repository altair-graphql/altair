import { BrowserWindow, ipcMain, WebContents } from 'electron';
import { store } from './store';
import { autoUpdater } from 'electron-updater';
import {
  IPC_EVENT_NAMES,
  SETTINGS_STORE_EVENTS,
} from '@altairgraphql/electron-interop';
import { isTrustedMainWindowSender } from '../../utils/ipc-security';

export const initSettingsStoreEvents = (
  getMainWindow: () => BrowserWindow | undefined
) => {
  ipcMain.on(SETTINGS_STORE_EVENTS.GET_SETTINGS_DATA, (e) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    e.returnValue = store.get('settings');
  });

  ipcMain.on(SETTINGS_STORE_EVENTS.UPDATE_SETTINGS_DATA, (e, value) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    e.returnValue = store.set('settings', value);
  });
};

export const initUpdateAvailableEvent = (
  webContent: WebContents,
  getMainWindow: () => BrowserWindow | undefined
) => {
  autoUpdater.on('update-available', () => {
    webContent.send(IPC_EVENT_NAMES.UPDATE_AVAILABLE);
  });
  ipcMain.on(IPC_EVENT_NAMES.RENDERER_UPDATE_APP, (e) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    autoUpdater.downloadUpdate();
  });
};
