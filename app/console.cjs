// [INPUT]: depends on Electron BrowserWindow, session, dialog, Menu and shell
// [OUTPUT]: provides openConsole and cloudAddress
// [POS]: 管理设备和官方云窗口，为远程网页保留浏览器权限边界。
// [PROTOCOL]: Update this header on change, then check AGENTS.md
const { BrowserWindow, dialog, Menu, session, shell } = require('electron');
const path = require('node:path');

const cloudHosts = { cn: 'glkvm.cn', global: 'glkvm.com' };
const icon = path.join(__dirname, '..', 'ui', 'icon.png');
const errorPage = path.join(__dirname, '..', 'ui', 'error.html');
const scopeByContents = new WeakMap();
const consoleWindows = new Map();
const configuredSessions = new WeakSet();
const immediatePermissions = new Set([
  'fullscreen', 'pointerLock', 'keyboardLock', 'clipboard-sanitized-write',
]);
const requestedPermissions = {
  media: '使用麦克风',
  'clipboard-read': '读取剪贴板',
  'local-network-access': '连接本地网络',
  'local-network': '连接本地网络',
};

function webURL(value) {
  try {
    const url = new URL(value);
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url;
  } catch {
    return null;
  }
  return null;
}

function cloudRegion(url) {
  if (url?.protocol !== 'https:' || url.port) return null;
  return Object.keys(cloudHosts).find((region) =>
    url.hostname === cloudHosts[region] || url.hostname.endsWith('.' + cloudHosts[region]),
  ) || null;
}

function cloudAddress(region) {
  if (!Object.hasOwn(cloudHosts, region)) throw new Error('请选择官方云区域。');
  return `https://www.${cloudHosts[region]}/`;
}

function allows(scope, url) {
  if (!url) return false;
  if (scope.region !== 'local') return cloudRegion(url) === scope.region;
  return url.origin === scope.url.origin || (
    scope.url.protocol === 'http:' && url.protocol === 'https:' &&
    !scope.url.port && !url.port && url.hostname === scope.url.hostname
  );
}

function permissionScope(contents, value, details) {
  if (!contents || contents.isDestroyed()) return null;
  const scope = scopeByContents.get(contents);
  const url = webURL(value);
  if (!scope || !url || !details.isMainFrame || details.embeddingOrigin ||
      !allows(scope, url) || webURL(contents.getURL())?.origin !== url.origin) return null;
  return { scope, url };
}

function getPartitionSession(region) {
  const partition = session.fromPartition(`persist:kvm-${region}`);
  if (configuredSessions.has(partition)) return partition;
  configuredSessions.add(partition);
  partition.setPermissionCheckHandler((contents, permission, origin, details) => {
    const context = permissionScope(contents, origin, details);
    if (!context || (permission === 'media' && details.mediaType !== 'audio')) return false;
    return immediatePermissions.has(permission) ||
      context.scope.granted.has(`${context.url.origin}/${permission}`);
  });
  partition.setPermissionRequestHandler((contents, permission, callback, details) => {
    const context = permissionScope(contents, details.requestingUrl, details);
    if (!context) return callback(false);
    if (immediatePermissions.has(permission)) return callback(true);
    const action = Object.hasOwn(requestedPermissions, permission) && requestedPermissions[permission];
    if (!action || (permission === 'media' && (
      details.mediaTypes?.length !== 1 || details.mediaTypes[0] !== 'audio'
    ))) return callback(false);
    const window = BrowserWindow.fromWebContents(contents);
    if (!window) return callback(false);
    const key = `${context.url.origin}/${permission}`;
    dialog.showMessageBox(window, {
      type: 'question',
      title: '控制台权限',
      message: `允许 ${context.url.host} ${action}？`,
      buttons: ['拒绝', '允许'],
      defaultId: 0,
      cancelId: 0,
    }).then(({ response }) => {
      const current = permissionScope(contents, details.requestingUrl, details);
      const approved = response === 1 && Boolean(current);
      if (approved) current.scope.granted.add(key);
      callback(approved);
    }).catch(() => callback(false));
  });
  return partition;
}

function windowPreferences(region) {
  return {
    session: getPartitionSession(region),
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    devTools: false,
  };
}

function showNotice(window, detail) {
  if (window.isDestroyed()) return;
  dialog.showMessageBox(window, {
    type: 'info',
    message: '此页面需要在系统浏览器中打开',
    detail,
    buttons: ['知道了'],
  }).catch(console.error);
}

function setupWindow(window, scope, showManager, initialAddress) {
  const contents = window.webContents;
  scopeByContents.set(contents, { ...scope, granted: new Set() });
  const title = scope.region === 'local'
    ? `${scope.url.host} · GLKVM 控制台`
    : `GLKVM 官方云 · ${scope.region === 'cn' ? '中国站' : '国际站'}`;
  const browserAddress = scope.region === 'local' ? scope.url.href : cloudAddress(scope.region);
  let reloadAddress = webURL(initialAddress)?.href || browserAddress;
  let fallbackShown = false;
  let timer;

  window.setTitle(title);
  window.on('page-title-updated', (event) => event.preventDefault());
  window.on('closed', () => clearTimeout(timer));

  function fallback(code) {
    if (window.isDestroyed() || fallbackShown) return;
    fallbackShown = true;
    clearTimeout(timer);
    contents.stop();
    const reason = /^ERR_CERT_|^ERR_SSL_/u.test(code) ? 'certificate' : code === 'TIMEOUT' ? 'timeout' : 'connection';
    window.loadFile(errorPage, { query: { reason } }).catch(console.error);
  }

  function load(url) {
    fallbackShown = false;
    reloadAddress = url;
    window.loadURL(url).catch((error) => {
      if (error.code !== 'ERR_ABORTED') fallback(String(error.code || 'CONNECTION'));
    });
  }

  window.setMenu(Menu.buildFromTemplate([
    {
      label: '会话',
      submenu: [
        { label: '设备列表', click: showManager },
        { label: '刷新控制台', click: () => load(reloadAddress) },
        { label: '在系统浏览器打开入口', click: () => shell.openExternal(browserAddress).catch(() =>
          showNotice(window, browserAddress)) },
        { type: 'separator' },
        { label: '关闭窗口', click: () => window.close() },
      ],
    },
    {
      label: '视图',
      submenu: [
        { label: '切换窗口全屏', click: () => window.setFullScreen(!window.isFullScreen()) },
        { label: '实际大小', click: () => contents.setZoomFactor(1) },
      ],
    },
  ]));
  window.setMenuBarVisibility(true);

  function rejectCrossOrigin(next) {
    const region = cloudRegion(next);
    if (scope.region === 'local' && region) {
      openConsole(next.href, region, showManager);
    } else {
      showNotice(window, '可从窗口的「会话」菜单在系统浏览器打开原始入口，再继续当前操作。');
    }
  }

  function guardNavigation(event) {
    if (!event.isMainFrame) return;
    const next = webURL(event.url);
    if (!allows(scope, next)) {
      event.preventDefault();
      rejectCrossOrigin(next);
    }
  }

  contents.on('will-navigate', guardNavigation);
  contents.on('will-redirect', guardNavigation);
  contents.setWindowOpenHandler(({ url }) => {
    const next = webURL(url);
    if (url === 'about:blank' || allows(scope, next)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 1110, height: 740, minWidth: 540, minHeight: 420,
          icon, title, webPreferences: windowPreferences(scope.region),
        },
        createWindow(options) {
          const child = new BrowserWindow(options);
          setupWindow(child, scope, showManager, url);
          return child.webContents;
        },
      };
    }
    rejectCrossOrigin(next);
    return { action: 'deny' };
  });
  contents.on('did-start-navigation', (event) => {
    if (!event.isMainFrame || event.isSameDocument || !allows(scope, webURL(event.url))) return;
    fallbackShown = false;
    reloadAddress = event.url;
    clearTimeout(timer);
    timer = setTimeout(() => fallback('TIMEOUT'), 22000);
  });
  contents.on('did-finish-load', () => {
    clearTimeout(timer);
    if (allows(scope, webURL(contents.getURL()))) reloadAddress = contents.getURL();
  });
  contents.on('did-navigate-in-page', (_event, url, isMainFrame) => {
    if (isMainFrame && allows(scope, webURL(url))) reloadAddress = url;
  });
  contents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
    if (isMainFrame && code !== -3 && allows(scope, webURL(url))) fallback(description);
  });
  return load;
}

function openConsole(address, region, showManager) {
  const url = webURL(address);
  const scope = { url, region };
  if (!allows(scope, url)) throw new Error('控制台地址无效。');
  const existing = consoleWindows.get(address);
  if (existing && !existing.isDestroyed()) {
    if (existing.isMinimized()) existing.restore();
    existing.focus();
    return;
  }
  const window = new BrowserWindow({
    width: 1110, height: 740, minWidth: 540, minHeight: 420,
    icon, backgroundColor: '#f4f5f0', webPreferences: windowPreferences(region),
  });
  consoleWindows.set(address, window);
  window.on('closed', () => consoleWindows.delete(address));
  setupWindow(window, scope, showManager, address)(address);
}

module.exports = { openConsole, cloudAddress };
