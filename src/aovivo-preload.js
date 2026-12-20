'use strict';
// Ponte da janela de transmissão (aovivo.html) com o app: só estes canais.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tx', {
  onCapturar: (cb) => ipcRenderer.on('tx:capturar', (_e, d) => cb(d)),
  onOferta: (cb) => ipcRenderer.on('tx:oferta', (_e, d) => cb(d)),
  onQuadro: (cb) => ipcRenderer.on('tx:quadro', (_e, d) => cb(d)),
  onParar: (cb) => ipcRenderer.on('tx:parar', (_e, d) => cb(d)),
  responder: (id, dados) => ipcRenderer.send('tx:resposta', { id, dados }),
  entrada: (conta, ev) => ipcRenderer.send('tx:entrada', { conta, ev }),
  estado: (conta, estado) => ipcRenderer.send('tx:estado', { conta, estado }),
  uso: (bytes) => ipcRenderer.send('tx:uso', { bytes }),
});
