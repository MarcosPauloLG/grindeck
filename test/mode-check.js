'use strict';

// Seletor Normal / Eco com contas reais e a janela à mostra:
// confere as opções de cada jogo em cada modo e mede a CPU e a RAM do app.
// Resgates das lives em ensaio (sem confirmar).
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PHASE = Number(process.env.PHASE || 60) * 1000;

module.exports = async function modeCheck({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const log = [];
  const say = (s) => { log.push(`${new Date().toLocaleTimeString('pt-BR')} ${s}`); fs.writeFileSync(path.join(out, 'mode-check.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(30000).then(() => null)]);
  const cores = require('os').cpus().length;

  // CPU média (% da máquina) e RAM do app durante "ms"
  async function measure(ms) {
    app.getAppMetrics();
    const samples = [];
    for (let t = 0; t < ms; t += 5000) {
      await sleep(5000);
      const m = app.getAppMetrics();
      samples.push({ cpu: m.reduce((s, x) => s + x.cpu.percentCPUUsage, 0) / cores, mb: m.reduce((s, x) => s + x.memory.workingSetSize, 0) / 1024, n: m.length });
    }
    const avg = (k) => samples.reduce((s, x) => s + x[k], 0) / samples.length;
    return `CPU ${avg('cpu').toFixed(1)}%  RAM ${(avg('mb') / 1024).toFixed(1)} GB  processos ${Math.round(avg('n'))}`;
  }

  async function state(label) {
    const st = await R(`Promise.all([...views.values()].map(async (v) => {
      const k = gameKind(v.p);
      const q = k === 'pokeafk' ? "(JSON.parse(localStorage.getItem('pokeafk.ui.settings')||'{}').perf)"
        : k === 'pokeidle' ? "(localStorage.getItem('cfg-ultra') + '/' + localStorage.getItem('cfg-economia') + ' telaUltra=' + !!document.querySelector('#ultra[aria-hidden=false]'))"
        : k === 'pokemoon' ? "(location.pathname + ' leve=' + localStorage.getItem('pmi_cfg_leve'))" : "''";
      const r = v.p.cpu === 'frozen' ? 'pausado' : v.ready ? await v.wv.executeJavaScript(q).catch((e) => 'erro ' + e.message) : 'não pronto';
      const box = v.el.querySelector('.game-summary');
      return v.p.name + ' ' + v.p.gameId + ': ' + r + (box && !box.hidden ? ' [resumo]' : '');
    }))`);
    say(`${label} seletor=${await R("document.getElementById('mode-select').value")} contas=${await R("cfg.panels.map((p) => p.cpu).join(',')")}`);
    for (const l of st || []) say('  ' + l);
  }

  const setMode = async (m) => say(`troca para ${m}: ${JSON.stringify(await R(`(() => { const s = document.getElementById('mode-select'); s.value = '${m}'; s.dispatchEvent(new Event('change')); return [s.value, cfg.panels.map((p) => p.cpu).join(',')]; })()`))}`);

  try {
    win.showInactive();
    win.setBounds({ x: -3000, y: 0, width: 1600, height: 1000 });
    await sleep(3000);
    await R(`doRedeem = async (lv) => { lv.p.lives.lastRedeem[lv.site] = Date.now(); }; true`);
    await R(`(() => { cfg.selectedGame = 'all'; layout(); return true; })()`);
    await sleep(60000);
    await state('INÍCIO');

    await setMode('normal');
    await sleep(45000);
    await state('NORMAL');
    say('NORMAL ' + await measure(PHASE));
    fs.writeFileSync(path.join(out, 'mode-normal.png'), (await win.webContents.capturePage()).toPNG());

    await setMode('eco');
    await sleep(45000);
    await state('ECO');
    say('ECO    ' + await measure(PHASE));
    fs.writeFileSync(path.join(out, 'mode-eco.png'), (await win.webContents.capturePage()).toPNG());

    // Botão da própria conta: só a primeira volta ao Normal
    await R(`(() => { const v = [...views.values()][0]; v.el.querySelector('.cpu-btn').click(); v.el.querySelector('.cpu-btn').click(); return true; })()`);
    await sleep(30000);
    await state('BOTÃO DA CONTA 1 (Eco → Pausado → Normal)');
    say('fim');
  } catch (e) {
    say('erro: ' + e.stack);
  } finally {
    quit();
  }
};
