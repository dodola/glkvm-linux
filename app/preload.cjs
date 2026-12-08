// [INPUT]: depends on Electron contextBridge, ipcRenderer and validated main IPC
// [OUTPUT]: provides window.kvm to ui/manager.js
// [POS]: 仅加载到本地管理器窗口。
// [PROTOCOL]: Update this header on change, then check AGENTS.md
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kvm', {
  list: () => ipcRenderer.invoke('devices:list'),
  save: (id, name, url) => ipcRenderer.invoke('devices:save', id, name, url),
  remove: (id) => ipcRenderer.invoke('devices:remove', id),
  discover: () => ipcRenderer.invoke('devices:discover'),
  connect: (url) => ipcRenderer.invoke('console:local', url),
  cloud: (region) => ipcRenderer.invoke('console:cloud', region),
  guide: () => ipcRenderer.invoke('console:guide'),
});
