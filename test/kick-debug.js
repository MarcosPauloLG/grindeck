'use strict';

// Acompanha o estado de uma live da Kick no app (sem login).
const { session, webContents } = require('electron');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function kickDebug({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js);
  try {
    await new Promise((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', r) : r()));
    await sleep(3000);
    const ks = session.fromPartition('persist:lives-check');
    const kj = await (await ks.fetch('https://kick.com/stream/livestreams/pt?page=1&limit=5&sort=desc', { headers: { Accept: 'application/json' } })).json();
    const slug = (kj.data || kj).map((s) => s.channel && s.channel.slug).filter(Boolean)[0];
    if (process.env.KD_BIG) await ui(`(() => { const l = document.getElementById('lives-layer'); l.style.width = '1280px'; l.style.height = '720px'; return true; })()`);
    await ui(`(() => { const p = cfg.panels[0]; const g = gameById(p.gameId); g.liveChannels = { twitch: [], kick: [${JSON.stringify(slug)}] };
      p.lives = sanitizeLives({ on: true, twitch: 0, kick: 1 }); refreshLives(); return true; })()`);
    for (let i = 0; i < 9; i++) {
      await sleep(10000);
      const st = await ui(`JSON.stringify([...liveViews.values()].map(l => ({ ready: l.ready, busy: l.busy, wc: l.wcId, note: l.note, playing: l.playing, logged: l.loggedIn, retry: !!l.retrySoon })))`);
      const g = webContents.getAllWebContents().find((w) => w.getType() === 'webview' && /kick\.com/.test(w.getURL()));
      const direct = g ? await Promise.race([g.mainFrame.executeJavaScript('JSON.stringify({ rs: document.readyState, v: !!document.querySelector("video"), login: !!document.querySelector("[data-testid=login]") })', true), sleep(5000).then(() => '"SEM RESPOSTA"')]) : 'sem webview';
      console.log(`t=${(i + 1) * 10}s ${st} | ${g ? g.getURL() : ''} loading=${g ? g.isLoading() : ''} ${direct}`);
    }
  } catch (e) {
    console.log('erro', e.message);
  } finally {
    quit();
  }
};
