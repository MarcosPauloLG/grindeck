'use strict';
// Entrar com o Google pelo navegador da pessoa (src/loginfora.js), no Brave, no Chrome e no
// Edge que estiverem instalados, com perfis descartáveis. A página é local e imita o que o
// app usa do jogo: a ficha de login do Firebase e a janela do Google. Nenhuma conta de verdade.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { BrowserWindow } = require('electron');
const fora = require('../src/loginfora');
const votelogin = require('../src/votelogin');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
const BASE = 'http://127.0.0.1:47817';
const POP = '/__/auth/handler?apiKey=x&authType=signInViaPopup&providerId=google.com';
const EXES = [['brave', 'Brave', ['LOCALAPPDATA', 'ProgramFiles'], 'BraveSoftware/Brave-Browser/Application/brave.exe'], ['chrome', 'Chrome', ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'], 'Google/Chrome/Application/chrome.exe'], ['edge', 'Edge', ['ProgramFiles(x86)', 'ProgramFiles'], 'Microsoft/Edge/Application/msedge.exe']]
  .map(([id, name, raizes, rel]) => ({ id, name, chromium: true, path: raizes.map((r) => process.env[r] && path.join(process.env[r], rel)).find((p) => p && fs.existsSync(p)) })).filter((b) => b.path);

// Ficha do tamanho da de verdade (os códigos são longos). "entra": quem abriu foi o navegador e a pessoa faz o login.
const pagina = (entra, quem) => `<!doctype html><title>jogo</title><b id="e">...</b><button id="g" onclick="window.pop = window.open('${POP}', '', 'width=500,height=600')">Continuar com o Google</button><script>
  const req = indexedDB.open('firebaseLocalStorageDb', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' });
  req.onsuccess = () => { const os = () => req.result.transaction('firebaseLocalStorage', 'readwrite').objectStore('firebaseLocalStorage');
    const ver = () => { const q = os().getAll(); q.onsuccess = () => { document.getElementById('e').textContent = q.result.map((x) => x.fbase_key.split(':')[1] + '=' + (x.value.uid || x.value)).join() || 'deslogado'; }; };
    const cod = (n) => Array.from({ length: n }, () => Math.random().toString(36).slice(2, 10)).join('');
    ver(); if (${entra}) setTimeout(() => { os().put({ fbase_key: 'firebase:outra', value: 'nao-levar' }); os().put({ fbase_key: 'firebase:authUser:chave:[DEFAULT]', value: { uid: '${quem}', email: 'x@y.z', providerData: [{ providerId: 'google.com' }], stsTokenManager: { refreshToken: cod(40), accessToken: cod(140), expirationTime: 1 } } }); ver(); }, 2500); };</script>`;

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  let entra = true;
  const srv = http.createServer((q, r) => {
    const marca = /Brave|Google Chrome|Microsoft Edge/.exec(q.headers['sec-ch-ua'] || '');
    r.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (q.url === '/') r.end(pagina(entra && !!marca, marca ? marca[0].split(' ').pop() : '')); else r.end('<!doctype html>parada');
  }).listen(47817, '127.0.0.1');
  const tela = (id) => ui(`views.get('${id}').wv.executeJavaScript("document.getElementById('e').textContent")`).catch(() => '');
  const clicar = (id) => ui(`views.get('${id}').wv.executeJavaScript("document.getElementById('g').click(); 1", true)`);
  const aviso = (id) => ui(`(() => { const o = views.get('${id}').el.querySelector('.overlay'); return o.hidden ? '' : o.innerText.replace(/\\s+/g, ' '); })()`);
  const toasts = () => ui('JSON.stringify(window.ditos)');
  const visiveis = () => BrowserWindow.getAllWindows().filter((w) => w !== win && !w.isDestroyed() && w.isVisible()).length;
  const ate = async (f, seg) => { const t = Date.now(); while (Date.now() - t < seg * 1000) { if (await f()) return Math.round((Date.now() - t) / 100) / 10; await sleep(300); } return null; };
  const dirDe = (b, nome) => votelogin.perfilDaConta(process.env.MULTIIDLE_DATA, nome, '', b);
  try {
    await sleep(3500);
    await ui(`appHidden = false; cfg.inicio = false; selectGame('all'); window.ditos = []; const t0 = toast; toast = (t) => { ditos.push(t); t0(t); }; true`); await sleep(1500);
    const v = 'https://valoridle.com.br';
    check('Reconhece só a janela do Google', fora._teste.ehGoogle(`${v}${POP}`, v) && fora._teste.ehGoogle('https://accounts.google.com/o/oauth2/v2/auth?x=1', v) && !fora._teste.ehGoogle(`https://outro.com${POP}`, v) && !fora._teste.ehGoogle(`${v}/loja`, v) && !fora._teste.ehGoogle('https://accounts.google.com.golpe.com/', v));
    check('Usa o navegador padrão do Windows (ou outro da família do Chrome, se for o Firefox)', votelogin.findChromium().chromium === true && (!votelogin.findBrowser().chromium || votelogin.findChromium().path === votelogin.findBrowser().path), votelogin.findBrowser().name);

    // Os navegadores instalados, ao mesmo tempo, cada um numa conta.
    const usados = EXES.map((b, i) => ({ b, id: `n${i + 1}`, nome: `Conta ${i + 1}` }));
    for (const u of usados) { fora._teste.navegador(u.b); await clicar(u.id); await sleep(400); }
    await sleep(1200);
    const av = []; for (const u of usados) av.push(await aviso(u.id));
    check('Clicou no Google: o painel avisa em qual navegador entrar', av.every((t, i) => t.includes(`Entre pelo ${usados[i].b.name}`) && /Entrar por aqui mesmo/.test(t)), av[0]);
    check('A janela do Grindeck não aparece', visiveis() === 0 && BrowserWindow.getAllWindows().length === 1, BrowserWindow.getAllWindows().length);
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'loginfora.png'), (await win.capturePage()).toPNG());
    await Promise.all(usados.map(async (u) => {
      const s = await ate(async () => /authUser=/.test(await tela(u.id)) && (await aviso(u.id)) === '', 40);
      const t = await tela(u.id);
      check(`${u.b.name}: entrou, a janela fechou sozinha e o painel abriu logado`, s !== null && t === `authUser=${u.b.name}`, `${s} s, ${t}`);
    }));
    await ate(async () => fora._teste.andando.size === 0, 10);
    check('Nenhum navegador do teste ficou aberto', usados.every((u) => !fs.existsSync(path.join(dirDe(u.b, u.nome), 'lockfile'))));
    const sobras = await Promise.all(usados.map((u) => fora._teste.ler(u.b.path, dirDe(u.b, u.nome), `${BASE}/favicon.png`)));
    check('A ficha de login não fica no navegador depois de trazida', sobras.every((s) => s.origem === BASE && s.itens.length === 0), sobras.map((s) => s.itens.length).join());
    check('Outra conta continua deslogada', await tela('n4') === 'deslogado', await tela('n4'));

    // Conta 4: a pessoa não entra.
    entra = false; const b = usados[0].b; fora._teste.navegador(b);
    const trava = path.join(dirDe(b, 'Conta 4'), 'lockfile'); fs.writeFileSync(trava, '');
    await clicar('n4'); await sleep(1200);
    check('Perfil já aberto: pede para fechar a outra janela', /já está aberto \(votação ou outro jogo\)/.test(await toasts()) && (await aviso('n4')) === '' && visiveis() === 0); fs.unlinkSync(trava);
    await clicar('n4'); await sleep(3500);
    const vez = fora._teste.andando.get('n4');
    require('child_process').execFile('taskkill.exe', ['/PID', String(vez.filho.pid)], { windowsHide: true }, () => {});
    const s2 = await ate(async () => /fechou antes de entrar/.test(await toasts()), 20);
    check('Fechou sem entrar: avisa e o jogo continua como estava', s2 !== null && (await aviso('n4')) === '' && await tela('n4') === 'deslogado', `${s2} s`);
    await clicar('n4'); await sleep(3000);
    await ui(`views.get('n4').el.querySelector('.overlay [data-act="overlay"]').click(); true`);
    const s3 = await ate(async () => fora._teste.andando.size === 0 && !fs.existsSync(trava), 15);
    await clicar('n4'); await sleep(1200);
    check('"Entrar por aqui mesmo": fecha o navegador e o próximo clique abre a janela do Grindeck', s3 !== null && visiveis() === 1 && (await aviso('n4')) === '', `${s3} s, ${visiveis()} janela`);
    for (const w of BrowserWindow.getAllWindows()) if (w !== win) w.destroy();
    await clicar('n5'); await sleep(1200);
    check('Jogo ainda não conferido: segue com a janela do Grindeck', visiveis() === 1 && fora._teste.andando.size === 0);
    for (const w of BrowserWindow.getAllWindows()) if (w !== win) w.destroy();
  } catch (e) { check('Erro no teste', false, e.stack); } finally {
    srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit();
  }
};
