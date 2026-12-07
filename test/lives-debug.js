'use strict';

// Diagnóstico: acompanha o carregamento das lives ao longo do tempo.
const { webContents } = require('electron');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function livesDebug({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js);
  win.show();
  await new Promise((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', r) : r()));
  await sleep(3000);
  
  await ui(`(() => {
    const p = cfg.panels[0]; const g = gameById(p.gameId);
    g.liveChannels = { twitch: ['gaules'], kick: [] };
    p.lives = sanitizeLives({ on: true, twitch: 1, kick: 0 });
    refreshLives(); return true; })()`);
  if (process.env.SHOW_LIVES === '1') { await sleep(1500); await ui('showLivesFor(cfg.panels[0].id)'); }

  for (let i = 0; i < 9; i++) {
    await sleep(5000);
    const guests = webContents.getAllWebContents().filter((w) => w.getType() === 'webview' && /twitch/.test(w.getURL()));
    const r = JSON.parse(await ui(`JSON.stringify([...liveViews.values()].map(lv => ({ ready: lv.ready, wcId: lv.wcId, note: lv.note, rect: (() => { const b = lv.wv.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; })() })))`));
    const g = guests.map((w) => ({ id: w.id, url: w.getURL().slice(0, 40), loading: w.isLoading(), crashed: w.isCrashed(), dbg: w.debugger.isAttached() }));
    let js = 'n/a';
    if (guests[0]) {
      js = await Promise.race([guests[0].executeJavaScript('document.readyState + " " + !!document.querySelector("video")'), sleep(4000).then(() => 'SEM RESPOSTA')]);
    }
    console.log(`t=${(i + 1) * 5}s renderer=${JSON.stringify(r)} guests=${JSON.stringify(g)} js=${js}`);
  }
  quit();
};
