const { app, BrowserWindow } = require('electron');
const path = require('path');
require('./db.cjs'); // initialize and migrate database on startup

/**
 * Creates the main application window.
 * Loads the Vite dev server in development, or the built index.html in production.
 */
function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'Tangping Finance',
  });

  const isDev = process.env.NODE_ENV === 'development';

  if (isDev) {
    // Vite default dev server port
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
    mainWindow.loadFile(indexPath);
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

