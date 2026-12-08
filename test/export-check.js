'use strict';
// Clica em Exportar dados no app. A janela "Salvar como" é respondida pelo teste.
const fs = require('fs');
const path = require('path');
const { dialog, app } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (name, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const destino = path.join(path.dirname(out), 'destino');
  fs.mkdirSync(destino, { recursive: true });
  let pedido = null;
  dialog.showSaveDialog = async (_w, o) => { pedido = o; return { canceled: false, filePath: path.join(destino, path.basename(o.defaultPath)) }; };
  try {
    await sleep(3000);
    await require('electron').session.fromPartition('persist:painel-e1').cookies.set({ url: 'https://idlepokemoon.com.br/', name: 'sessao_teste', value: 'abc123', expirationDate: Date.now() / 1000 + 86400 });
    await ui(`openSettings(); true`);
    await sleep(500);
    await ui(`document.getElementById('btn-export-data').click(); true`);
    let msg = '';
    for (let i = 0; i < 40 && !msg; i++) { await sleep(250); msg = await ui(`document.getElementById('data-io-msg').hidden ? '' : document.getElementById('data-io-msg').textContent`); }
    const dia = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
    check('Abre só o "Salvar como"', !!pedido && pedido.title === 'Salvar os dados do MultiIdle');
    check('Nome já preenchido', pedido && path.basename(pedido.defaultPath) === `MultiIdle dados ${dia}`, pedido && pedido.defaultPath);
    check('Lugar padrão: Área de Trabalho', pedido && path.dirname(pedido.defaultPath) === app.getPath('desktop'));
    const fora = path.join(destino, `MultiIdle dados ${dia}`);
    const pasta = path.join(fora, 'dados');
    check('Pasta "dados" dentro da "MultiIdle dados"', fs.existsSync(path.join(pasta, 'config.json')) && fs.readdirSync(fora).join() === 'dados', fs.readdirSync(fora).join());
    check('Mensagem de pronto (sem aviso confuso)', /^Pronto!/.test(msg) && !/em uso/.test(msg), msg.slice(0, 140));
    check('Pasta criada com config.json', fs.existsSync(path.join(pasta, 'config.json')));
    const cfg = JSON.parse(fs.readFileSync(path.join(pasta, 'config.json'), 'utf8'));
    check('Leva as contas', cfg.panels.length === 2, cfg.panels.map((p) => p.name).join(', '));
    check('Leva os logins (logins.json + portatil.json)', fs.existsSync(path.join(pasta, 'logins.json')) && fs.existsSync(path.join(pasta, 'portatil.json')));
    check('Leva as partições das contas', fs.existsSync(path.join(pasta, 'Partitions')));
    const caches = [];
    const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) { if (/^(cache|code cache|gpucache)$/i.test(e.name)) caches.push(e.name); walk(path.join(d, e.name)); } } };
    walk(pasta);
    check('Sem caches', caches.length === 0, caches.join(','));
    await ui(`document.getElementById('btn-export-data').click(); true`);
    await sleep(2500);
    check('Exportar de novo cria "(2)" sem apagar a primeira', fs.existsSync(path.join(`${fora} (2)`, 'dados', 'config.json')) && fs.existsSync(path.join(pasta, 'config.json')));
    await ui(`document.getElementById('data-io-msg').scrollIntoView(); true`);
    await sleep(300);
    fs.writeFileSync(path.join(out, 'export.png'), (await win.capturePage()).toPNG());
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
