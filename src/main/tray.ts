import { Tray, Menu, nativeImage, BrowserWindow, app } from 'electron';
import path from 'path';
import { setEnabled } from './keyboard-listener';

let tray: Tray | null = null;

function getTrayIconPath(): string {
  // In production, resources are in the app's resource directory
  // In development, they're relative to the project root
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'tray-icon.png');
  }
  return path.join(__dirname, '../../resources/tray-icon.png');
}

export function createTray(mainWindow: BrowserWindow): Tray {
  let icon: Electron.NativeImage;
  try {
    icon = nativeImage.createFromPath(getTrayIconPath());
    // Resize for tray (16x16 on most platforms)
    icon = icon.resize({ width: 16, height: 16 });
  } catch (error) {
    console.warn('Failed to load tray icon:', error);
    icon = nativeImage.createEmpty();
  }

  tray = new Tray(icon);
  tray.setToolTip(`Text Expander v${app.getVersion()}`);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: `Version ${app.getVersion()}`,
      enabled: false,
    },
    { type: 'separator' },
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
        setEnabled(menuItem.checked);
        mainWindow.webContents.send('expansion:toggle', menuItem.checked);
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.quit();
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
