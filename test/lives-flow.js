'use strict';

// Teste das Lives com canais reais que estão no ar agora (sem login).
const { session, webContents } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

module.exports = async function livesFlow({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js);
  const outDir = process.env.MULTIIDLE_SHOTS || __dirname;
  const shot = async (name) => fs.writeFileSync(path.join(outDir, `${name}.png`), (await win.capturePage()).toPNG());
  try {
    win.show();
    await new Promise((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', r) : r()));
    await sleep(4000);

    // Canais ao vivo agora
    const ks = session.fromPartition('persist:lives-check');
    const kj = await (await ks.fetch('https://kick.com/stream/livestreams/pt?page=1&limit=5&sort=desc', { headers: { Accept: 'application/json' } })).json();
    const kickLive = (kj.data || kj).map((s) => s.channel && s.channel.slug).filter(Boolean)[0];
    console.log('kick ao vivo:', kickLive);

    await ui(`(() => {
      const p = cfg.panels[0]; const g = gameById(p.gameId);
      g.liveChannels = { twitch: ['canal_offline_xyz_123', 'gaules'], kick: ['canal-offline-xyz-123', ${JSON.stringify(kickLive)}] };
      p.lives = sanitizeLives({ on: true, twitch: 1, kick: 1, rewardTwitch: 'Prêmio de teste' });
      refreshLives(); return true; })()`);
    await sleep(15000);

    let keys = JSON.parse(await ui('JSON.stringify([...liveViews.keys()])'));
    check('Abre só canais ao vivo, pulando os offline', keys.length === 2 && keys.some((k) => k.endsWith('|twitch|gaules'))
      && keys.some((k) => k.endsWith(`|kick|${kickLive}`)), keys.join(' , '));
    const badge = await ui('(() => { const b = document.querySelector(".panel .lives-badge"); return b && !b.hidden ? b.textContent.trim() : null; })()');
    check('Selo de lives no painel', badge === '2', String(badge));
    const pages = webContents.getAllWebContents().filter((w) => w.getType() === 'webview' && /twitch.tv|kick.com/.test(w.getURL()));
    check('Modo leve: nenhuma página de live aberta só para assistir', pages.length === 0, `${pages.length} páginas`);

    // Estado lido sem página (API), sem login nesta sessão de teste
    await ui('stateTick()');
    await sleep(20000);
    await ui('stateTick()');
    await sleep(3000);
    const st = JSON.parse(await ui(`JSON.stringify([...liveViews.values()].map(lv => ({ site: lv.site, ch: lv.channel, loggedIn: lv.loggedIn, note: lv.note, info: lv.el.querySelector('.info').textContent })))`));
    console.log(JSON.stringify(st, null, 2));
    const tw = st.find((x) => x.site === 'twitch');
    check('Twitch sem login é detectado (sem página)', tw && tw.loggedIn === false && /sem login/.test(tw.note), tw && tw.note);
    const kk = st.find((x) => x.site === 'kick');
    check('Kick sem login é detectado (sem página)', kk && kk.loggedIn === false && /sem login/.test(kk.note), kk && kk.note);

    // Mostrar lives
    await ui('showLivesFor(cfg.panels[0].id)');
    await sleep(1500);
    await shot('lives-01-mostrar');
    const shown = await ui('document.getElementById("lives-layer").classList.contains("shown")');
    check('Mostrar lives traz a camada para a frente', shown);

    // Seguir lives: uma janela por live, com o login da conta e sem som
    const { BrowserWindow } = require('electron');
    const before = new Set(BrowserWindow.getAllWindows());
    await ui('document.getElementById("lives-follow").click()');
    await sleep(4000);
    const fw = BrowserWindow.getAllWindows().filter((w) => !before.has(w));
    const part = await ui('livesPartition(cfg.panels[0])');
    const urls = fw.map((w) => w.webContents.getURL());
    check('Seguir lives abre uma janela por live', fw.length === 2 && urls.some((u) => /twitch\.tv\/gaules/.test(u)) && urls.some((u) => /kick\.com\//.test(u)), urls.join(' , '));
    check('Seguir lives usa o login da conta e abre sem som',
      fw.every((w) => w.webContents.session === session.fromPartition(part) && w.webContents.isAudioMuted()));
    fw.forEach((w) => w.close());
    await ui('hideLives()');

    await ui('selectGame(cfg.panels[0].gameId); document.getElementById("btn-lives").click()');
    await sleep(800);
    await shot('lives-02-config');
    const form = JSON.parse(await ui(`JSON.stringify({ tw: document.getElementById('form-lives').twitch.value, on: document.querySelector('#lives-accounts [data-f=on]').checked, rw: rewardValue(document.querySelector('#lives-accounts tr[data-id]'), 'rewardTwitch') })`));
    check('Configuração mostra canais e conta', form.tw.includes('gaules') && form.on && form.rw === 'Prêmio de teste', JSON.stringify(form));
    // Desliga a Twitch para a conta pelo formulário
    await ui(`(() => { document.querySelector('#lives-accounts [data-f=twitch]').value = 0; document.getElementById('form-lives').requestSubmit(); })()`);
    await sleep(6000);
    keys = JSON.parse(await ui('JSON.stringify([...liveViews.keys()])'));
    check('Twitch = 0 fecha a live da Twitch', keys.length === 1 && keys[0].includes('|kick|'), keys.join(' , '));

    const logText = await ui('api.livesReadLog()');
    check('Registro grava aberturas e fechamentos', /começou a assistir gaules/.test(logText) && /parou de assistir gaules/.test(logText));
    console.log('\n--- registro ---\n' + logText.split('\n').slice(0, 8).join('\n'));
  } catch (err) {
    check('Erro inesperado', false, err.stack);
  }
  console.log(`\nRESULTADO: ${results.filter(Boolean).length}/${results.length} passaram`);
  quit();
};
