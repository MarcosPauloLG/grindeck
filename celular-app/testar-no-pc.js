'use strict';
// Abre o app do celular no PC, numa janela do tamanho de um celular (Edge ou Chrome).
// Para parear: no Grindeck, Configurações > Celular > Conectar celular > "Copiar código";
// na janela, abra "A câmera não funcionou?", cole e use o PIN.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const os = require('os');

const WWW = path.join(__dirname, 'www');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => {
  const nome = path.basename(decodeURIComponent((req.url || '/').split('?')[0])) || 'index.html';
  const f = path.join(WWW, nome);
  if (!f.startsWith(WWW) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(f));
});
// Porta fixa: o pareamento fica guardado entre uma vez e outra.
srv.listen(47990, '127.0.0.1', () => {
  const url = 'http://localhost:47990/index.html';
  const nav = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].find((p) => fs.existsSync(p));
  const perfil = path.join(os.tmpdir(), 'grindeck-celular-no-pc');
  console.log(`App do celular em ${url}`);
  console.log('Deixe esta janela aberta enquanto testa. Feche-a para parar.');
  if (nav) spawn(nav, [`--app=${url}`, '--window-size=412,860', `--user-data-dir=${perfil}`, '--no-first-run'], { detached: true, stdio: 'ignore' }).unref();
  else console.log('Não achei o Edge nem o Chrome: abra o endereço acima no navegador.');
});
