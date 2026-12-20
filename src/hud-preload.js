'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hud', {
  onDados: (cb) => ipcRenderer.on('hud:dados', (_e, d) => cb(d)),
  fechar: () => ipcRenderer.send('hud:fechar'),
  abrirConta: (id) => ipcRenderer.send('hud:conta', String(id)),
  abrirJanela: () => ipcRenderer.send('hud:janela'),
});
