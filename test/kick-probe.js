'use strict';

// Diagnóstico do player da Kick: o vídeo roda sozinho? O que tem na página?
const { webContents, session } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function kickProbe({ win, quit }) {
  win.show();
  await new Promise((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', r) : r()));
  await sleep(2000);
  const ks = session.fromPartition('persist:lives-check');
  const kj = await (await ks.fetch('https://kick.com/stream/livestreams/pt?page=1&limit=5&sort=desc', { headers: { Accept: 'application/json' } })).json();
  const slug = (kj.data || kj).map((s) => s.channel && s.channel.slug).filter(Boolean)[0];
  const g = webContents.getAllWebContents().find((w) => w.getType() === 'webview');
  const url = `https://player.kick.com/${slug}${process.env.KICK_QS || ''}`;
  console.log('abrindo', url);
  g.loadURL(url).catch(() => {});
  for (let i = 0; i < 6; i++) {
    await sleep(5000);
    const r = await Promise.race([g.mainFrame.executeJavaScript(`(() => {
      const v = document.querySelector('video');
      const btns = [...document.querySelectorAll('button')].map(b => (b.getAttribute('aria-label') || b.textContent || '').trim()).filter(Boolean).slice(0, 12);
      return JSON.stringify({ video: !!v, paused: v ? v.paused : null, muted: v ? v.muted : null, readyState: v ? v.readyState : null, t: v ? Math.round(v.currentTime) : null, btns, text: document.body.innerText.slice(0, 160) });
    })()`, true), sleep(4000).then(() => '"SEM RESPOSTA"')]);
    console.log(`t=${(i + 1) * 5}s ${r}`);
    if (i === 1) {
      await g.mainFrame.executeJavaScript('(() => { const v = document.querySelector("video"); if (v) { v.muted = true; return v.play().then(() => "play ok", (e) => "play erro: " + e.message); } return "sem video"; })()', true)
        .then((x) => console.log('play():', x));
    }
  }
  const img = await win.capturePage();
  fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS || __dirname, 'kick-probe.png'), img.toPNG());
  quit();
};
