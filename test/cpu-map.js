'use strict';

// Liga cada processo do app ao que ele mostra (qual jogo, qual página), para medir a CPU de fora.
const { webContents } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function cpuMap({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(30000).then(() => null)]);
  try {
    await sleep(3000);
    await R(`doRedeem = async (lv) => { lv.p.lives.lastRedeem[lv.site] = Date.now(); }; true`);
    await sleep(Number(process.env.WAIT || 90) * 1000);
    const names = await R(`Object.fromEntries([...views.values()].filter(v => v.wcId != null).map(v => [v.wcId, v.p.name + '/' + v.p.gameId + ' (' + effectiveMode(v) + ')']))`) || {};
    const map = {};
    for (const wc of webContents.getAllWebContents()) {
      const pid = wc.getOSProcessId();
      const label = names[wc.id] || (wc === win.webContents ? 'janela do MultiIdle' : `${wc.getType()} ${wc.getURL().slice(0, 60)}`);
      map[pid] = map[pid] ? `${map[pid]} + ${label}` : label;
    }
    fs.writeFileSync(path.join(out, 'cpu-map.json'), JSON.stringify(map));
    await sleep(Number(process.env.SECS || 60) * 1000);
  } catch (e) {
    fs.writeFileSync(path.join(out, 'cpu-map.json'), JSON.stringify({ erro: e.message }));
  } finally {
    quit();
  }
};
