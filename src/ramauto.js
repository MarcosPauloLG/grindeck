'use strict';
// Memória parada das contas fora da tela.
//
// Um jogo aberto guarda na RAM muita coisa que não usa enquanto ninguém olha para ele (imagens,
// telas, código). Aqui essas páginas voltam para o Windows; o jogo segue rodando e, quando precisa
// de alguma, o Windows devolve. Medido com 25 contas: de 8,2 GB para uns 5 GB, sem fechar nada.
//
// O que sai da RAM pode ir para o disco, então: só conta fora da tela, só com a RAM do PC já
// ocupada, uma vez, e de novo apenas se a memória dela crescer bastante, com espera longa entre
// uma vez e outra.

const os = require('os');
const { app, ipcMain, webContents } = require('electron');

const MIN = 60 * 1000;
// sobra: com metade da RAM do PC livre não há por que mexer.
const T = { fora: 2 * MIN, base: 5 * MIN, deNovo: 60 * MIN, voltou: 15 * MIN, sobra: 0.5 };
const MINIMO_MB = 30;
const CRESCEU = 1.4;

// O número do Windows por processo (workingSetSize) conta várias vezes o que os processos dividem:
// com 25 contas dava 15 GB em vez de 8. O menor entre ele e a memória própria chega bem mais perto.
function memKB(m) {
  const ws = m.memory.workingSetSize || 0;
  const p = m.memory.privateBytes || 0;
  return p ? Math.min(ws, p) : ws;
}

const fichas = new Map(); // pid -> { fora, vez, base, voltou }

// Decide quem recolher agora. "procs": [{ pid, mb, fora }]
function escolher(procs, agora) {
  const vivos = new Set(procs.map((p) => p.pid));
  for (const pid of fichas.keys()) if (!vivos.has(pid)) fichas.delete(pid);
  const lista = [];
  for (const { pid, mb, fora } of procs) {
    const f = fichas.get(pid) || {};
    fichas.set(pid, f);
    if (!fora) { f.fora = 0; if (f.vez) f.voltou = true; continue; }
    if (!f.fora) f.fora = agora;
    if (f.vez && !f.base && agora - f.vez >= T.base) f.base = mb;
    if (agora - f.fora < T.fora || mb < MINIMO_MB) continue;
    if (f.vez && (agora - f.vez < (f.voltou ? T.voltou : T.deNovo) || mb < (f.base || Infinity) * CRESCEU)) continue;
    lista.push(pid);
  }
  return lista;
}

// Na conta, conta também os quadros internos do jogo. Na janela do app não: ela lista as contas.
function pidsDe(wc) {
  try { return wc.getType() !== 'webview' ? [wc.getOSProcessId()] : [wc.getOSProcessId(), ...wc.mainFrame.framesInSubtree.map((f) => f.osProcessId)]; } catch { return []; }
}

function iniciar({ janela, ligado, devolver, ocupado }) {
  let rodando = false;
  ipcMain.on('ram:na-tela', async (e, ids) => {
    const win = janela();
    if (!win || win.isDestroyed() || e.sender !== win.webContents || !Array.isArray(ids)) return;
    if (rodando || !ligado() || ocupado() || os.freemem() / os.totalmem() > T.sobra) return;
    // Fica de fora o que está à vista: a janela do app, janelas abertas e as contas na tela.
    const naTela = new Set();
    for (const wc of webContents.getAllWebContents()) {
      if (wc.isDestroyed() || wc.getType() === 'backgroundPage') continue;
      if (wc.getType() !== 'webview' || ids.includes(wc.id) || wc.isDevToolsOpened()) for (const pid of pidsDe(wc)) naTela.add(pid);
    }
    const procs = app.getAppMetrics().filter((m) => m.type === 'Tab')
      .map((m) => ({ pid: m.pid, mb: memKB(m) / 1024, fora: !naTela.has(m.pid) }));
    const lista = escolher(procs, Date.now());
    if (!lista.length) return;
    rodando = true;
    try {
      await devolver(lista);
      for (const pid of lista) { const f = fichas.get(pid); if (f) Object.assign(f, { vez: Date.now(), base: 0, voltou: false }); }
    } finally { rodando = false; }
  });
}

module.exports = { iniciar, memKB, _teste: { escolher, fichas, T } };
