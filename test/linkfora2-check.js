'use strict';
// Link clicado no jogo, com o navegador de verdade num perfil descartável: abre o site falso duas
// vezes e confere que o login ficou salvo. A janela aparece por uns segundos e fecha sozinha.
const http = require('http');
const path = require('path');
const { execFile } = require('child_process');
const { webContents, session } = require('electron');
const fora = require('../src/linkfora');
const votelogin = require('../src/votelogin');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
const JOGO = 'http://127.0.0.1:47824';
const VOTO = 'http://voto.localhost:47824';
const CONTA = 'http://conta.localhost:47824';
const LOGIN = `${CONTA}/oauth2/authorize?client_id=1&redirect_uri=x`;
const PAG = `<!doctype html><title>jogo</title><style>a,button{display:block;height:28px;width:300px;font-size:16px}</style>
  <a id="voto" href="${VOTO}/votar?nick=Teste" target="_blank" rel="noopener noreferrer">Votar</a>
  <button id="tarde" onclick="setTimeout(() => window.open('${VOTO}/pagar', '_blank', 'noopener'), 1500)">Pagar</button>
  <button id="dentro" onclick="window.open('/loja', 'loja', 'width=500,height=400')">Loja</button>
  <a id="wiki" href="/wiki" target="_blank">Wiki do jogo</a>
  <a id="mesma" href="https://discord.com/invite/teste">Discord na mesma aba</a>
  <a id="ir" href="/ir">Link que passa pelo jogo</a>
  <a id="interno" href="/mapa">Página do jogo</a>
  <a id="entrar2" href="/api/auth/start">Entrar na mesma aba</a>
  <button id="vazia" onclick="const w = window.open('', '_blank'); setTimeout(() => { w.location.href = '${VOTO}/comunidade'; }, 700)">Comunidade</button>
  <button id="vazialogin" onclick="const w = window.open('about:blank', 'tw', 'width=540,height=600'); setTimeout(() => { w.location.href = '${LOGIN}'; }, 500)">Ligar conta</button>
  <button id="login" onclick="window.open('${LOGIN}', '', 'width=400,height=400')">Entrar</button>`;

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const vistas = [];
  const srv = http.createServer((q, r) => {
    r.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (q.headers.host.startsWith('voto.') && q.url.startsWith('/votar')) {
      vistas.push({ url: q.url, logado: /conta=ok/.test(q.headers.cookie || '') });
      r.setHeader('Set-Cookie', 'conta=ok; HttpOnly; Path=/; Max-Age=999999');
      r.end('<!doctype html><title>Teste automatico</title><h2 style="font-family:sans-serif">Teste automático do Grindeck: esta janela fecha sozinha.</h2>');
    } else if (q.url === '/ir' || q.url === '/api/auth/start') { r.writeHead(302, { Location: q.url === '/ir' ? `${VOTO}/evento` : LOGIN }); r.end();
    } else if (q.url.startsWith('/oauth2/authorize')) { r.writeHead(302, { Location: `${CONTA}/tela-de-senha` }); r.end();
    } else r.end(q.url === '/' ? PAG : `<!doctype html><title>${q.url}</title>pagina`);
  }).listen(47824, '127.0.0.1');
  const guest = (id) => webContents.getAllWebContents().find((w) => !w.isDestroyed() && w.getType() === 'webview' && w.session === session.fromPartition(`persist:painel-${id}`));
  // Clique de verdade (não um .click() de script), no meio do botão.
  const clicar = async (id, alvo) => {
    const g = guest(id);
    const [x, y] = await g.executeJavaScript(`(() => { const b = document.getElementById('${alvo}').getBoundingClientRect(); return [Math.round(b.x + 60), Math.round(b.y + 12)]; })()`);
    for (const type of ['mouseDown', 'mouseUp']) g.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 });
  };
  try {
    await sleep(3000);
    await ui(`appHidden = false; cfg.inicio = false; selectGame('all'); window.ditos = []; const t0 = toast; toast = (t) => { ditos.push(t); t0(t); }; true`); await sleep(1500);
    // De verdade, num perfil descartável: o login fica salvo de uma vez para a outra?
    const b = votelogin.findChromium();
    const dados = process.env.MULTIIDLE_DATA;
    fora._teste.abrir((p, url) => votelogin.open(dados, p.name, url, p.id, null, { abas: true }));
    const vez = async () => {
      const n = vistas.length; await clicar('k1', 'voto');
      for (let i = 0; i < 40 && vistas.length === n; i++) await sleep(300);
      await sleep(4000); // o navegador novo ainda está se arrumando
      const ps = `$ErrorActionPreference='SilentlyContinue'; for ($i = 0; $i -lt 8; $i++) { $p = Get-CimInstance Win32_Process -Filter "Name='${path.basename(b.path)}'" | Where-Object { $_.CommandLine -like '*${path.basename(path.dirname(dados))}*' -and $_.CommandLine -notmatch '--type=' }; if (-not $p) { 'fechou'; break }; foreach ($x in $p) { [void](Get-Process -Id $x.ProcessId).CloseMainWindow() }; Start-Sleep 1 }`;
      return new Promise((r) => execFile('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true }, (_e, out) => r(/fechou/.test(out))));
    };
    const fechou = [await vez(), await vez()];
    check(`No ${b.name}: entrou uma vez, na outra já estava logado`, vistas.length === 2 && !vistas[0].logado && vistas[1].logado, JSON.stringify(vistas.map((v) => v.logado)));
    check('Fechou a janela, o navegador sai de vez (não fica gastando memória)', fechou.every(Boolean), JSON.stringify(fechou));
  } catch (e) { check('Erro no teste', false, e.stack); } finally {
    srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit();
  }
};
