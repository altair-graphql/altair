import { STORE_EVENTS } from '@altairgraphql/electron-interop';
import { BrowserWindow, ipcMain } from 'electron';
import { PersistentStore } from '../store';
import { isTrustedMainWindowSender } from '../utils/ipc-security';

export const initMainProcessStoreEvents = (
  getMainWindow: () => BrowserWindow | undefined
) => {
  const store = new PersistentStore();

  ipcMain.on(STORE_EVENTS.LENGTH, (e) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    e.returnValue = store.size;
  });

  ipcMain.on(STORE_EVENTS.CLEAR, (e) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    e.returnValue = store.clear();
  });

  ipcMain.on(STORE_EVENTS.GET_ITEM, (e, key) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    e.returnValue = store.get(key);
  });

  ipcMain.on(STORE_EVENTS.KEY_BY_INDEX, (e, index) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    const key = Object.keys(store.store)[index];
    e.returnValue = key || null;
  });

  ipcMain.on(STORE_EVENTS.REMOVE_ITEM, (e, key) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    e.returnValue = store.delete(key);
  });

  ipcMain.on(STORE_EVENTS.SET_ITEM, (e, key, value) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    e.returnValue = store.set(key, value);
  });

  ipcMain.on(STORE_EVENTS.GET_STORE_OBJECT, (e) => {
    if (!isTrustedMainWindowSender(e, getMainWindow())) return;
    e.returnValue = store.store;
  });
};
