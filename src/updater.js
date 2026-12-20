'use strict';

// Atualização automática pelas releases do GitHub (repositório público).
// Procura ao abrir e a cada 4 horas, baixa em segundo plano e avisa a janela.
// Antes de instalar, confere se a versão foi assinada pela chave do Grindeck
// (src/assinatura.js): sem assinatura válida, não instala. A nova versão é
// instalada ao clicar em "Reiniciar e atualizar" ou ao sair do app.
// O instalador mantém a pasta "dados" (contas e logins).

const { app } = require('electron');
const fs = require('fs');
const { conferir } = require('./assinatura');

const REPO = 'MarcosPauloLG/grindeck';
// Endereço do assinatura.json de cada versão (nos testes, um servidor local).
const urlAssinatura = (v) => (process.env.MULTIIDLE_UPDATE_SIG
  ? `${process.env.MULTIIDLE_UPDATE_SIG.replace(/\/$/, '')}/assinatura.json`
  : `https://github.com/${REPO}/releases/download/v${v}/assinatura.json`);

const EVERY = 4 * 60 * 60 * 1000;
const st = { state: 'idle', version: null, percent: 0, error: null };
let updater = null;
let notify = () => {};

function set(patch) {
  Object.assign(st, patch);
  notify({ ...st, current: app.getVersion() });
}

function init(send) {
  notify = send;
  // Só na versão instalada (ou quando um teste aponta para um servidor de teste).
  if (!app.isPackaged && !process.env.MULTIIDLE_UPDATE_TEST) return;
  // Versão experimental: instala do lado da normal e nunca se atualiza sozinha.
  if (require('../package.json').experimental) return;
  try {
    ({ autoUpdater: updater } = require('electron-updater'));
  } catch (err) {
    console.warn('[atualização] indisponível:', err.message);
    return;
  }
  if (process.env.MULTIIDLE_UPDATE_TEST) {
    updater.forceDevUpdateConfig = true;
    updater.updateConfigPath = process.env.MULTIIDLE_UPDATE_TEST;
  }
  updater.autoDownload = true;
  // Só instala ao sair depois que a assinatura foi conferida.
  updater.autoInstallOnAppQuit = false;
  updater.allowPrerelease = false;
  updater.logger = null;
  updater.on('checking-for-update', () => set({ state: 'checking', error: null }));
  updater.on('update-not-available', () => set({ state: 'latest' }));
  updater.on('update-available', (i) => set({ state: 'downloading', version: i.version, percent: 0 }));
  updater.on('download-progress', (p) => set({ state: 'downloading', percent: Math.round(p.percent || 0) }));
  updater.on('update-downloaded', (i) => { conferirBaixada(i); });
  updater.on('error', (err) => set({ state: 'error', error: String((err && err.message) || err).split('\n')[0].slice(0, 160) }));
  setTimeout(check, 15000);
  setInterval(check, EVERY);
}

// Baixou: confere a assinatura antes de liberar a instalação.
async function conferirBaixada(i) {
  set({ state: 'conferindo', version: i.version, percent: 100 });
  let ok = false;
  try {
    const r = await fetch(urlAssinatura(i.version), { cache: 'no-store' });
    if (r.ok) ok = await conferir({ arquivo: i.downloadedFile, versao: i.version, dados: await r.json() });
  } catch { ok = false; }
  if (ok) {
    updater.autoInstallOnAppQuit = true;
    set({ state: 'ready' });
    return;
  }
  updater.autoInstallOnAppQuit = false;
  try { if (i.downloadedFile) fs.rmSync(i.downloadedFile, { force: true }); } catch { /* fica para a próxima */ }
  set({ state: 'recusada', error: null });
}

const snap = () => ({ ...st, current: app.getVersion(), enabled: !!updater });

function check() {
  if (!updater || ['downloading', 'conferindo', 'ready'].includes(st.state)) return snap();
  updater.checkForUpdates().catch(() => { /* o evento "error" já avisa */ });
  return snap();
}

// Fecha o app e instala em silêncio; o app abre de novo sozinho no fim.
function install(beforeQuit) {
  if (!updater || st.state !== 'ready') return false;
  beforeQuit();
  setImmediate(() => updater.quitAndInstall(true, true));
  return true;
}

module.exports = { init, check, install, state: snap };
