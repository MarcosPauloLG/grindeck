'use strict';
// Clique automático em "Continuar como <conta>" do PokeAFK, com página falsa
// (o teste aponta pokeafk.io para este computador; não acessa o jogo).
const path = require('path');
const http = require('http');
const { BrowserWindow, session } = require('electron');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAG = {
  '/': '<button id="b">Entrar com outra conta</button><script>window.clicou="";setTimeout(()=>{const b=document.createElement("button");b.textContent="› Continuar como LoboMarz4";b.onclick=()=>{clicou="continuar"};document.body.appendChild(b);document.getElementById("b").onclick=()=>{clicou="outra"}},1200)</script>',
  '/duas': '<button onclick="clicou=1">Continuar como A</button><button onclick="clicou=2">Continuar como B</button><script>window.clicou=""</script>',
};
module.exports = async function ({ quit }) {
  let falhas = 0;
  const ok = (c, n, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!c) falhas++; };
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(`<!doctype html><body>${PAG[q.url] || ''}</body>`); });
  await new Promise((r) => srv.listen(47995, '127.0.0.1', r));
  const ses = session.fromPartition('teste-continuar');
  const abrir = async (url) => {
    const w = new BrowserWindow({ show: false, webPreferences: { session: ses, preload: path.join(__dirname, '..', 'src', 'game-preload.js'), contextIsolation: true, sandbox: true } });
    await w.loadURL(url);
    return w;
  };
  try {
    const w1 = await abrir('http://pokeafk.io:47995/');
    await sleep(3000);
    ok(await w1.webContents.executeJavaScript('clicou') === 'continuar', 'PokeAFK: clica sozinho em "Continuar como" (mesmo aparecendo depois)');
    const w2 = await abrir('http://pokeafk.io:47995/duas');
    await sleep(2000);
    ok(await w2.webContents.executeJavaScript('clicou') === '', 'Com duas contas na tela, não escolhe nenhuma');
    const w3 = await abrir('http://127.0.0.1:47995/');
    await sleep(3000);
    ok(await w3.webContents.executeJavaScript('clicou') === '', 'Em outro site não clica em nada');
    for (const w of [w1, w2, w3]) w.destroy();
  } catch (e) { ok(false, 'Erro no teste', e.stack); }
  srv.close();
  console.log(`RESULTADO: ${falhas ? `${falhas} falha(s)` : 'OK'}`);
  quit();
};
