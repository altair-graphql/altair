import type { BrowserWindow, IpcMainEvent, WebContents } from 'electron';
import { describe, expect, it } from 'vitest';
import { isTrustedMainWindowSender } from './ipc-security';

describe('isTrustedMainWindowSender', () => {
  const createFixture = () => {
    const mainFrame = {};
    const webContents = { mainFrame } as unknown as WebContents;
    const mainWindow = {
      isDestroyed: () => false,
      webContents,
    } as unknown as BrowserWindow;
    const event = {
      sender: webContents,
      senderFrame: mainFrame,
    } as unknown as IpcMainEvent;

    return { event, mainWindow, webContents };
  };

  it('accepts events from the main window main frame', () => {
    const { event, mainWindow } = createFixture();

    expect(isTrustedMainWindowSender(event, mainWindow)).toBe(true);
  });

  it('rejects events from another web contents or frame', () => {
    const { event, mainWindow } = createFixture();

    expect(
      isTrustedMainWindowSender({ ...event, sender: {} } as IpcMainEvent, mainWindow)
    ).toBe(false);
    expect(
      isTrustedMainWindowSender(
        { ...event, senderFrame: {} } as IpcMainEvent,
        mainWindow
      )
    ).toBe(false);
  });

  it('rejects events after the main window is destroyed', () => {
    const { event, mainWindow } = createFixture();
    const destroyedWindow = {
      ...mainWindow,
      isDestroyed: () => true,
    } as BrowserWindow;

    expect(isTrustedMainWindowSender(event, destroyedWindow)).toBe(false);
  });
});
