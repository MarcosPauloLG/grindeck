'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getConfig: () => ipcRenderer.invoke('config:get'),
  saveConfig: (data) => ipcRenderer.send('config:save', data),
  setCpu: (wcId, mode, rate) => ipcRenderer.invoke('panel:cpu', { wcId, mode, rate }),
  clearData: (partition) => ipcRenderer.invoke('panel:clear-data', partition),
  openDevTools: (wcId) => ipcRenderer.invoke('panel:devtools', wcId),
  metrics: () => ipcRenderer.invoke('app:metrics'),
  relaunch: () => ipcRenderer.invoke('app:relaunch'),
  hideToTray: () => ipcRenderer.invoke('app:hide'),
  dataInfo: () => ipcRenderer.invoke('app:data-info'),
  openDataFolder: () => ipcRenderer.invoke('app:open-data'),
  extList: () => ipcRenderer.invoke('ext:list'),
  extAddStore: (link) => ipcRenderer.invoke('ext:add-store', link),
  extAddFolder: () => ipcRenderer.invoke('ext:add-folder'),
  extRemove: (key) => ipcRenderer.invoke('ext:remove', key),
  extToggle: (key, on) => ipcRenderer.invoke('ext:toggle', key, on),
  openWindow: (url, partition, opts) => ipcRenderer.invoke('app:open-window', { url, partition, opts }),
  livesStatus: (channels) => ipcRenderer.invoke('lives:status', channels),
  livesExec: (wcId, code) => ipcRenderer.invoke('lives:exec', { wcId, code }),
  livesLog: (line) => ipcRenderer.invoke('lives:log', line),
  liteSync: (list) => ipcRenderer.invoke('lite:sync', list),
  liteStates: () => ipcRenderer.invoke('lite:states'),
  liteRefresh: (key) => ipcRenderer.invoke('lite:refresh', key),
  liteRewards: (key) => ipcRenderer.invoke('lite:rewards', key),
  livesReadLog: () => ipcRenderer.invoke('lives:read-log'),
  onTrayCommand: (cb) => ipcRenderer.on('tray:command', (_e, data) => cb(data)),
  onVisibility: (cb) => ipcRenderer.on('app:visibility', (_e, data) => cb(data)),
});
