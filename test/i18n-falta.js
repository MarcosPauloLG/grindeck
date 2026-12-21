'use strict';
// Lista os textos que ainda aparecem em português com o app em inglês (cada janela aberta).
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true).catch((e) => 'ERR ' + e.message);
  await sleep(5000);
  await ui(`(() => {
    const idle = views.get('a1'); idle.ready = true; idle.resumo = { kind: 'pokeidle', t: Date.now(), d: { ok: true, nick: 'main', estado: 'caçando', ms: 2 * 3600000, xpT: 283600000, xpP: 500000, gold: 3280000, abates: 1986, capturas: 33, shVistos: 1, shinies: 0, drops: [{ nome: 'Pokébola', n: 3 }] } };
    const moon = views.get('a3'); moon.ready = true; moon.resumo = { kind: 'pokemoon', t: Date.now(), d: { ok: true, trainer: 'Ash', trainerLevel: 87, xpPct: 42, hunt: 'Rota 12', xpHour: 2310000, goldHour: 8400, gold: 2350000, shinies: 1, kills: 3410, secs: 5400, loot: [] } };
    const afk = views.get('a4'); afk.ready = true; afk.resumo = { kind: 'pokeafk', t: Date.now(), d: { ok: true, hunting: true, place: 'Floresta', clock: '3:12:05', tiles: [{ l: 'XP do treinador', v: '48,2 mil/h', s: '' }, { l: 'XP do Pokémon', v: '8 mil/h', s: '' }, { l: '₽ (saldo)', v: '₽12.900/h', s: '' }, { l: 'Abates', v: '320/h', s: '842 na sessão' }, { l: 'Capturas', v: '17/h', s: '' }], rows: [], caps: [] } };
    views.get('a2').overlay = 'crash';
    if (typeof aviso === 'function') { aviso('net', 'A internet caiu. Os jogos podem parar até voltar.', true); aviso('app', 'Grindeck atualizado para a versão 0.8.0.'); }
    const s = document.getElementById('idioma-select'); s.value = 'en'; s.dispatchEvent(new Event('change'));
    return true; })()`);
  const coletar = `(() => {
    const out = new Set();
    const PT = /[ãõçáéíóúâêô]|\\b(de|do|da|dos|das|que|para|com|não|uma|um|os|no|na|em|ao|conta|contas|jogo|jogos|clique|abrir|fechar|sem|ou|e|por|mais|até|horas|lives|ligar|mostrar|voltar|todas|nenhum|nenhuma|aqui|agora|você|seu|sua)\\b/i;
    const andar = (el) => {
      if (['SCRIPT','STYLE','WEBVIEW'].includes(el.tagName)) return;
      for (const a of ['title','placeholder','aria-label']) { const v = el.getAttribute && el.getAttribute(a); if (v && PT.test(v) && !(i18nAttr.get(el) || {})[a] && i18nAchar(i18nNorm(v)) == null && v !== (window.__en_ok||'')) out.add('@' + i18nNorm(v)); }
      if (i18nRico.has(el)) return;
      if (i18nEhFrase(el)) { const k = i18nTextoFrase(el); if (PT.test(k) && i18nAchar(k) == null) out.add('#' + k); return; }
      for (const n of el.childNodes) {
        if (n.nodeType === 3) { const k = i18nNorm(n.textContent); if (k && PT.test(k) && (i18nAchar(k) == null || i18nNorm(n.textContent) === k && i18nAchar(k) !== k) && !i18nTexto.has(n)) out.add(k); }
        else if (n.nodeType === 1) andar(n);
      }
    };
    andar(document.body);
    return [...out];
  })()`;
  const tudo = new Map();
  const add = async (onde) => { await sleep(500); const r = await ui(coletar); if (Array.isArray(r)) for (const x of r) if (!tudo.has(x)) tudo.set(x, onde); else console.log('ERRO coletar', onde, r); };
  const fechar = () => ui(`document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelectorAll('.menu, .ctx-menu').forEach((m) => m.remove && m.remove()); true`);
  await ui(`cfg.inicio = false; selectGame('all'); true`); await add('grade');
  await ui(`abrirInicio('inicio'); true`); await add('inicio');
  await ui(`abrirInicio('ext'); true`); await add('extensoes');
  await ui(`cfg.inicio = false; selectGame('pokeidle'); true`); await add('jogo pokeidle');
  await ui(`views.get('a1').p.cpu = 'eco'; applyCpu(views.get('a1')); true`); await sleep(1500); await add('eco card');
  await ui(`openLivesConfig('pokeidle'); true`); await add('lives'); fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'idioma-en-lives.png'), (await win.capturePage()).toPNG()); await fechar();
  await ui(`document.getElementById('dlg-lives-log').showModal(); true`); await add('lives log'); await fechar();
  await ui(`openHunts('pokeidle', 'a1'); true`); await sleep(1500); await add('cacadas'); await fechar();
  await ui(`precoAbrir(); true`); await add('preco'); await fechar();
  await ui(`openRmt(); true`); await add('rmt'); await fechar();
  await ui(`openRestock(views.get('a1')); true`); await add('restock'); await fechar();
  await ui(`abrirAvisos(); true`); await add('avisos'); await fechar();
  await ui(`openPanelDialog(); true`); await add('nova conta'); await fechar();
  await ui(`openPanelDialog(cfg.panels[0]); true`); await add('editar conta'); await fechar();
  await ui(`openGameDialog(); true`); await add('novo jogo'); await fechar();
  await ui(`renderManage(); document.getElementById('dlg-manage').showModal(); true`); await add('gerenciar'); await fechar();
  await ui(`openPanelMenu(views.get('a1'), document.querySelector('.panel .panel-head')); true`); await add('menu conta'); await fechar();
  await ui(`openGameMenu(gameById('pokeidle'), document.getElementById('game-home')); true`); await add('menu jogo'); await fechar();
  await ui(`openVote(document.getElementById('game-home')); true`); await add('votar'); await fechar();
  await ui(`document.getElementById('btn-obj').click(); true`); await add('objetivos');
  await ui(`consumoMostrar(true); true`); await add('consumo'); await ui(`consumoMostrar(false); true`);
  await ui(`openSettings(); cfgSecao('celular'); true`); await add('config celular');
  await ui(`cfgSecao('extensoes'); true`); await add('config ext'); await fechar();
  await ui(`confirmBox({ title: 'Remover conta', message: 'teste' }); true`); await add('confirm'); await fechar();
  const lista = [...tudo].map(([k, o]) => o + '\t' + k).join('\n');
  fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'falta.tsv'), lista);
  // Sobram só nomes dados pelo usuário, endereços, itens do jogo e falsos positivos.
  const reais = [...tudo.keys()].filter((k) => !/Conta \d|https?:|Pokébola|Português|^Bônus|Mirror|E\.g\.|Poké XP/.test(k));
  console.log((reais.length === 0 ? 'PASS' : 'FAIL') + '  Todas as janelas abertas em inglês, sem texto em português' + (reais.length ? '  (' + reais.join(' | ') + ')' : ''));
  console.log('RESULTADO: ' + (reais.length === 0 ? 1 : 0) + '/1 passaram');
  quit();
};
