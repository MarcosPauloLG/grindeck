'use strict';

// Contador anônimo de uso: no máximo 1 vez por dia manda à ponte um código aleatório
// (criado só para isso) e a versão do app. Nada de conta, login, jogo ou nome.
// Só manda depois que a pessoa aceita no aviso; desliga em Configurações.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app, ipcMain } = require('electron');
const { url } = require('./nuvem-config');

let ctx = null;
let timer = null;
let mandando = false;

const arquivo = () => path.join(app.getPath('userData'), 'uso.json');
const hoje = () => new Date().toISOString().slice(0, 10);
const aceito = () => ctx.getConfig().settings.contarUso === true;
function ler() {
  try { const d = JSON.parse(fs.readFileSync(arquivo(), 'utf8')); if (/^[0-9a-f]{32}$/.test(d.id)) return d; } catch { /* cria um novo */ }
  return { id: crypto.randomBytes(16).toString('hex'), dia: '' };
}

async function mandar() {
  if (!url || !aceito() || mandando) return false;
  const d = ler();
  if (d.dia === hoje()) return false;
  mandando = true;
  try {
    const dia = hoje();
    fs.writeFileSync(arquivo(), JSON.stringify(d)); // sem gravar o código, não manda (contaria dobrado)
    const r = await fetch(`${url}/v1/uso`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: d.id, v: app.getVersion() }), signal: AbortSignal.timeout(15000) });
    if (!r.ok) return false;
    fs.writeFileSync(arquivo(), JSON.stringify({ id: d.id, dia }));
    return true;
  } catch { return false; } finally { mandando = false; }
}

function iniciar(opts) {
  ctx = opts;
  ipcMain.handle('uso:ativo', (e) => (ctx.ehJanela(e) ? !!url : false));
  ipcMain.handle('uso:mudar', (e, sim) => {
    if (!ctx.ehJanela(e)) return null;
    ctx.getConfig().settings.contarUso = sim === true;
    ctx.save();
    if (sim === true) return mandar();
    try { fs.rmSync(arquivo(), { force: true }); } catch { /* segue */ }
    return false;
  });
  setTimeout(mandar, 20000);
  timer = setInterval(mandar, 3600000);
}
function parar() { clearInterval(timer); }

module.exports = { iniciar, parar };
