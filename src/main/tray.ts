import { Tray, Menu, nativeImage, BrowserWindow } from 'electron';
import path from 'path';

let tray: Tray | null = null;

export function createTray(mainWindow: BrowserWindow): Tray {
  // Create a simple 16x16 tray icon using nativeImage
  // In production, replace with a proper icon file
  const icon = nativeImage.createEmpty();

  tray = new Tray(icon);
  tray.setToolTip('Milestones Text Expander');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show Window',
      click: () => {
        mainWindow.show();
        mainWindow.focus();
      },
    },
    {
      label: 'Enabled',
      type: 'checkbox',
      checked: true,
      click: (menuItem) => {
        mainWindow.webContents.send('expansion:toggle', menuItem.checked);
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        mainWindow.destroy();
        if (tray) {
          tray.destroy();
          tray = null;
        }
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  return tray;
}

export function destroyTray(): void {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}
