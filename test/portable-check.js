'use strict';

// Modo portátil: confere se as lives abrem logadas (Twitch e Kick) com os dados
// da pasta portátil. Não resgata nada. PHASE=salvar só abre e sai (para gravar logins.json).
const { session } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function check({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, `portable-${process.env.PHASE || 'check'}.txt`), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(30000).then(() => null)]);
  try {
    await sleep(2500);
    await R('maybeRedeem = async () => {}; true');
    const st = require('../src/portable').state;
    say(`portatil=${st.portable} outroPC=${st.newMachine} restaurados=${st.imported}`);
    const parts = await R('cfg.panels.map(p => p.partition)');
    let total = 0;
    for (const p of parts || []) total += (await session.fromPartition(p).cookies.get({})).length;
    say(`cookies nas contas agora: ${total}`);
    if (process.env.PHASE === 'salvar') { await sleep(5000); return; }
    let lives = [];
    const anyOn = await R('cfg.panels.some(p => p.lives && p.lives.on)');
    for (let i = 0; i < (anyOn ? 20 : 0); i++) {
      await sleep(8000);
      lives = (await R(`[...liveViews.values()].map(l => ({ key: l.key, logado: l.loggedIn, saldo: l.balanceText }))`)) || [];
      if (lives.length && lives.every((l) => l.logado != null)) break;
    }
    say('diagnóstico: ' + JSON.stringify(await R(`({ ligadas: cfg.panels.filter(p => p.lives && p.lives.on).map(p => p.name + '/' + p.gameId), status: liveStatus })`)));
    for (const l of lives) say(`${l.key}: logado=${l.logado} saldo=${l.saldo}`);
    // Confere direto nos sites, com o login de cada conta que tem Twitch/Kick
    const { BrowserWindow } = require('electron');
    const checks = { twitch: ['https://www.twitch.tv/', `document.querySelector('[data-a-target="user-menu-toggle"]') ? true : (document.querySelector('[data-a-target="login-button"]') ? false : null)`],
      kick: ['https://kick.com/', `(() => { if (document.readyState !== 'complete' || document.querySelectorAll('[data-testid]').length < 5) return null; return document.querySelector('[data-testid="login"]') ? false : true; })()`] };
    for (const p of parts || []) {
      const ck = await session.fromPartition(p).cookies.get({});
      const has = { twitch: ck.some((c) => c.name === 'auth-token' && /twitch/.test(c.domain)), kick: ck.some((c) => c.name === 'session_token' && /kick/.test(c.domain)) };
      for (const site of ['twitch', 'kick']) {
        if (!has[site]) continue;
        const w = new BrowserWindow({ show: false, width: 1280, height: 800, webPreferences: { partition: p } });
        w.loadURL(checks[site][0]).catch(() => {});
        let r = null;
        for (let i = 0; i < 20 && r == null; i++) { await sleep(3000); r = await Promise.race([w.webContents.executeJavaScript(checks[site][1], true).catch(() => null), sleep(4000).then(() => null)]); }
        say(`site ${site} com ${p}: logado=${r}`);
        lives.push({ logado: r });
        w.destroy();
      }
    }
    const ok = lives.length > 0 && lives.every((l) => l.logado === true);
    say(`RESULTADO: ${ok ? 'TUDO LOGADO' : 'FALTOU LOGIN'} (${lives.length} lives)`);
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
