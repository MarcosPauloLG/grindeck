'use strict';

// Extensão do Chrome a partir de uma pasta (EXT_DIR), nas contas reais do PokeIdle:
// instala, recarrega um PokeIdle e confere que a extensão e a compra automática
// funcionam juntas. Depois desliga e remove. Nada é comprado.
const fs = require('fs');
const path = require('path');
const extensions = require('../src/extensions');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function extCheck({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const log = [];
  const say = (s) => { log.push(s); fs.writeFileSync(path.join(out, 'ext-check.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(30000).then(() => 'tempo esgotado')]);
  try {
    await sleep(3000);
    await R(`doRedeem = async (lv) => { lv.p.lives.lastRedeem[lv.site] = Date.now(); }; true`);
    const added = extensions.addFolder(process.env.EXT_DIR);
    say('instalada: ' + JSON.stringify(added));
    const parts = await R('cfg.panels.map((p) => p.partition)');
    await extensions.loadAll(parts);
    say('carregada: ' + JSON.stringify(extensions.view()));
    say('lista (tela): ' + JSON.stringify(await R('api.extAddFolder ? api.extList() : null')));
    await R(`(() => { for (const v of views.values()) if (gameKind(v.p) === 'pokeidle' && v.ready) v.wv.reload(); return true; })()`);
    await sleep(40000);
    const st = await R(`Promise.all([...views.values()].filter((v) => gameKind(v.p) === 'pokeidle' && v.ready).map((v) => v.wv.executeJavaScript(
      "({ hunt: typeof window.__pokeidleHunt, painel: !!document.querySelector('.pih-painel, #pih-apoio, [class^=pih-]'), compra: !!(window.__multiidlePoke && window.__multiidlePoke.eu), ouro: window.__multiidlePoke && window.__multiidlePoke.eu && window.__multiidlePoke.eu.gold })"
    ).then((r) => v.p.name + ' ' + JSON.stringify(r)).catch((e) => v.p.name + ' erro ' + e.message)))`);
    for (const l of st || []) say(l);
    // Abre as Configurações para ver a lista
    await R(`openSettings(); true`);
    await sleep(1500);
    say('na tela: ' + await R(`document.getElementById('ext-list').innerText.replace(/\\s+/g, ' ')`));
    fs.writeFileSync(path.join(out, 'ext-settings.png'), (await win.webContents.capturePage()).toPNG());
    // Desliga e remove
    await R(`api.extToggle(${JSON.stringify(added.key)}, false).then((r) => JSON.stringify(r.list))`).then((r) => say('desligada: ' + r));
    await R(`api.extRemove(${JSON.stringify(added.key)}).then((r) => JSON.stringify(r.list))`).then((r) => say('removida: ' + r));
    say('pasta apagada: ' + !fs.existsSync(path.join(require('electron').app.getPath('userData'), 'extensions', added.folder)));
    say('fim');
  } catch (e) {
    say('erro: ' + e.stack);
  } finally {
    quit();
  }
};
