'use strict';

// Diagnóstico: a Twitch responde num painel comum (sem o passo de qualidade)?
const { webContents } = require('electron');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function livesDebug2({ win, quit }) {
  win.show();
  await new Promise((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', r) : r()));
  await sleep(2000);
  const guest = () => webContents.getAllWebContents().find((w) => w.getType() === 'webview');
  const g = guest();
  g.on('did-finish-load', () => console.log('did-finish-load', g.getURL()));
  g.on('did-fail-load', (_e, code, desc, url, main) => main && console.log('did-fail-load', code, desc, url));
  g.on('will-prevent-unload', () => console.log('will-prevent-unload'));
  g.on('console-message', (e) => { if (e.level === 'error') console.log('console:', String(e.message).slice(0, 160)); });
  g.loadURL('https://www.twitch.tv/gaules').catch((err) => console.log('loadURL erro', err.message));
  for (let i = 0; i < 6; i++) {
    await sleep(5000);
    const js = await Promise.race([g.mainFrame.executeJavaScript('document.readyState + " video=" + !!document.querySelector("video") + " summary=" + !!document.querySelector("[data-test-selector=community-points-summary]") + " login=" + !!document.querySelector("[data-a-target=login-button]")'), sleep(4000).then(() => 'SEM RESPOSTA')]);
    console.log(`t=${(i + 1) * 5}s loading=${g.isLoading()} js=${js}`);
  }
  quit();
};
