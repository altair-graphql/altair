import type { BrowserWindow, IpcMainEvent, IpcMainInvokeEvent } from 'electron';

type RendererIpcEvent = IpcMainEvent | IpcMainInvokeEvent;

export const isTrustedMainWindowSender = (
  event: RendererIpcEvent,
  mainWindow?: BrowserWindow
) =>
  !!mainWindow &&
  !mainWindow.isDestroyed() &&
  event.sender === mainWindow.webContents &&
  event.senderFrame === mainWindow.webContents.mainFrame;
