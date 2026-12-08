'use strict';

// Compra automática do PokeIdle com contas reais, SEM comprar: o envio ao
// servidor é trocado por um falso que só anota o que seria mandado.
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function restockCheck({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const log = [];
  const say = (s) => { log.push(s); fs.writeFileSync(path.join(out, 'restock-check.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(30000).then(() => 'tempo esgotado')]);
  try {
    await sleep(3000);
    await R(`doRedeem = async (lv) => { lv.p.lives.lastRedeem[lv.site] = Date.now(); }; true`);
    // Nenhuma conta com compra ligada durante o teste.
    await R(`(() => { for (const p of cfg.panels) p.restock = sanitizeRestock({ on: false }); return true; })()`);
    await sleep(45000);
    const res = await R(`(async () => {
      const out = [];
      for (const v of views.values()) {
        if (gameKind(v.p) !== 'pokeidle' || !v.ready) continue;
        const info = await v.wv.executeJavaScript(\`(() => { const h = window.__multiidlePoke; if (!h) return 'sem gancho';
          window.__sent = []; h.__realWs = h.ws; h.ws = { readyState: 1, send: (s) => window.__sent.push(JSON.parse(s)) };
          return { conectado: !!(h.__realWs && h.__realWs.readyState === 1), ouro: h.eu && h.eu.gold, bolas: h.eu && h.eu.balls, revive205: h.eu && h.eu.items && h.eu.items[205], potion204: h.eu && h.eu.items && h.eu.items[204], catalogo: (h.bolas || []).length }; })()\`);
        // Força comprar tudo para ver a montagem (só no envio falso).
        const r = sanitizeRestock({ on: true, balls: { on: true, id: 4, below: 1e9, keep: 1e9 }, revive: { on: true, id: 205, below: 1e9, keep: 1e9 }, potion: { on: true, id: 204, below: 1e9, keep: 1e9 }, potionFirst: true, goldFloor: 1000000 });
        const run = await v.wv.executeJavaScript(RESTOCK_RUN(r, restockPrices()));
        const sent = await v.wv.executeJavaScript('(() => { const h = window.__multiidlePoke; h.ws = h.__realWs; return window.__sent; })()');
        out.push({ conta: v.p.name, info, run, sent });
      }
      return out;
    })()`);
    say(JSON.stringify(res, null, 1));
    // Janela de configuração
    await R(`(() => { const v = [...views.values()].find((x) => gameKind(x.p) === 'pokeidle'); openRestock(v); return true; })()`);
    await sleep(2000);
    fs.writeFileSync(path.join(out, 'restock-dialog.png'), (await win.webContents.capturePage()).toPNG());
    say('menu: ' + await R(`(() => { const v = [...views.values()].find((x) => gameKind(x.p) === 'pokeidle'); return gameKind(v.p) === 'pokeidle' ? 'tem item no menu' : 'sem'; })()`));
    say('fim');
  } catch (e) {
    say('erro: ' + e.stack);
  } finally {
    quit();
  }
};
