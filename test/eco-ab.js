'use strict';

// Compara a CPU com o modo eco (limitação de CPU do DevTools) ligado e desligado.
// Marca no arquivo eco-ab.txt quando cada fase começa, para medir de fora.
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function ecoAB({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const log = [];
  const say = (s) => { log.push(`${new Date().toLocaleTimeString('pt-BR')} ${s}`); fs.writeFileSync(path.join(out, 'eco-ab.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(30000).then(() => null)]);
  try {
    await sleep(3000);
    await R(`doRedeem = async (lv) => { lv.p.lives.lastRedeem[lv.site] = Date.now(); }; true`);
    await sleep(80000);
    say('modos: ' + JSON.stringify(await R('[...views.values()].map(v => v.p.name + "/" + v.p.gameId + "=" + effectiveMode(v))')));
    say('FASE A (eco como está)');
    await sleep(60000);
    await R(`(() => { cfg.settings.ecoOffscreen = false; cfg.settings.ecoWhenHidden = false; applyAll(); return true; })()`);
    await sleep(8000);
    say('modos: ' + JSON.stringify(await R('[...views.values()].map(v => v.p.name + "/" + v.p.gameId + "=" + effectiveMode(v))')));
    say('FASE B (eco desligado)');
    await sleep(60000);
    say('fim');
  } catch (e) {
    say('erro: ' + e.stack);
  } finally {
    quit();
  }
};
