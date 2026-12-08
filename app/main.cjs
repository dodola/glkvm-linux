// [INPUT]: depends on Electron, ./devices.cjs, ./discovery.cjs and ./console.cjs
// [OUTPUT]: provides desktop startup and validated manager IPC
// [POS]: 创建本地管理器，协调书签、发现和会话窗口。
// [PROTOCOL]: Update this header on change, then check AGENTS.md
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createDeviceStore, normalizeAddress } = require('./devices.cjs');
const { discoverDevices } = require('./discovery.cjs');
const { openConsole, cloudAddress } = require('./console.cjs');

const managerFile = path.join(__dirname, '..', 'ui', 'index.html');
let manager;

function showManager() {
  if (manager && !manager.isDestroyed()) {
    if (manager.isMinimized()) manager.restore();
    manager.show();
    manager.focus();
    return;
  }
  manager = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 620,
    minHeight: 560,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'ui', 'icon.png'),
    backgroundColor: '#f4f5f0',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  manager.removeMenu();
  manager.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  manager.webContents.on('will-navigate', (event) => event.preventDefault());
  manager.loadFile(managerFile).catch(console.error);
  manager.on('closed', () => { manager = null; });
}

function handle(channel, callback) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (event.sender !== manager?.webContents ||
        event.senderFrame !== event.sender.mainFrame ||
        event.senderFrame.url !== pathToFileURL(managerFile).href) {
      return { ok: false, error: '操作来源无效。' };
    }
    try {
      return { ok: true, data: await callback(...args) };
    } catch (error) {
      return { ok: false, error: error.message || '操作失败，请重试。' };
    }
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setName('GLKVM Linux');
  app.setDesktopName('glkvm-linux.desktop');
  app.on('second-instance', showManager);
  app.whenReady().then(() => {
    const store = createDeviceStore(app.getPath('userData'));
    handle('devices:list', () => store.list());
    handle('devices:save', (id, name, url) => store.save(id, name, url));
    handle('devices:remove', (id) => store.remove(id));
    handle('devices:discover', discoverDevices);
    handle('console:local', (url) => openConsole(normalizeAddress(url), 'local', showManager));
    handle('console:cloud', (region) => openConsole(cloudAddress(region), region, showManager));
    handle('console:guide', () => shell.openExternal(
      'https://docs.gl-inet.com/kvm/en/user_guide/gl-rm10/quick_setup_guide/',
    ));
    showManager();
  });
  app.on('window-all-closed', () => app.quit());
}
