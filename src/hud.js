'use strict';

// ---------------------------------------------------------------------------
// Mini-HUD: janelinha sempre por cima com o resumo das contas.
// A janela principal manda os números (hud:dados); aqui só repassamos.
// Posição, tamanho e se estava aberto ficam em config.hud.
// ---------------------------------------------------------------------------

const path = require('path');
const { BrowserWindow, ipcMain, screen } = require('electron');

let ctx = null;
let hud = null;
let ultimo = null;
let boundsTimer = null;

const vivo = () => hud && !hud.isDestroyed();
const aberto = () => vivo();

function avisarPrincipal() {
  const w = ctx.janela();
  if (w && !w.isDestroyed()) w.webContents.send('hud:estado', { aberto: aberto() });
  if (ctx.mudou) ctx.mudou();
}

function guardar(abertoAgora) {
  const cfg = ctx.getConfig();
  const b = vivo() ? hud.getBounds() : (cfg.hud || {});
  cfg.hud = { x: b.x, y: b.y, width: b.width, height: b.height, aberto: abertoAgora };
  ctx.save();
}

// Põe dentro de uma tela visível (se a tela de antes sumiu, vai para o canto da principal).
function posicao() {
  const h = ctx.getConfig().hud || {};
  const width = Math.max(220, Math.min(600, Number(h.width) || 280));
  const height = Math.max(120, Math.min(900, Number(h.height) || 320));
  const area = screen.getPrimaryDisplay().workArea;
  let { x, y } = h;
  const dentro = Number.isFinite(x) && Number.isFinite(y) && screen.getAllDisplays()
    .some((d) => x >= d.workArea.x - 50 && y >= d.workArea.y - 10 && x + 80 <= d.workArea.x + d.workArea.width && y + 40 <= d.workArea.y + d.workArea.height);
  if (!dentro) { x = area.x + area.width - width - 16; y = area.y + 16; }
  return { x, y, width, height };
}

function abrir() {
  if (vivo()) { hud.showInactive(); return; }
  hud = new BrowserWindow({
    ...posicao(),
    minWidth: 220,
    minHeight: 120,
    frame: false,
    transparent: false,
    backgroundColor: '#14161c',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    show: false,
    title: 'Grindeck · Mini-HUD',
    icon: ctx.icon(),
    webPreferences: {
      preload: path.join(__dirname, 'hud-preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  hud.setAlwaysOnTop(true, 'floating');
  hud.removeMenu();
  hud.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  hud.webContents.on('will-navigate', (e) => e.preventDefault());
  hud.loadFile(path.join(__dirname, 'hud.html'));
  hud.once('ready-to-show', () => { if (vivo()) { hud.showInactive(); hud.webContents.send('hud:idioma', (ctx.getConfig().settings || {}).idioma || 'pt'); if (ultimo) hud.webContents.send('hud:dados', ultimo); } });
  const salvarLogo = () => { clearTimeout(boundsTimer); boundsTimer = setTimeout(() => guardar(true), 500); };
  hud.on('move', salvarLogo);
  hud.on('resize', salvarLogo);
  hud.on('closed', () => { hud = null; avisarPrincipal(); });
  guardar(true);
  avisarPrincipal();
}

function fechar() {
  if (!vivo()) return;
  guardar(false);
  hud.close();
}

function alternar() {
  if (vivo()) fechar(); else abrir();
  return aberto();
}

function iniciar(opts) {
  ctx = opts;
  const deHud = (e) => vivo() && e.sender === hud.webContents;

  ipcMain.handle('hud:alternar', (e, quer) => {
    if (!ctx.ehJanela(e)) return aberto();
    if (quer === true) abrir();
    else if (quer === false) fechar();
    else alternar();
    return aberto();
  });
  ipcMain.handle('hud:aberto', (e) => (ctx.ehJanela(e) ? aberto() : false));
  ipcMain.on('hud:dados', (e, dados) => {
    if (!ctx.ehJanela(e) || !dados || typeof dados !== 'object') return;
    ultimo = dados;
    if (vivo()) hud.webContents.send('hud:dados', dados);
  });

  // Vindos da janelinha
  ipcMain.on('hud:fechar', (e) => { if (deHud(e)) fechar(); });
  ipcMain.on('hud:conta', (e, id) => {
    if (!deHud(e) || typeof id !== 'string' || id.length > 80) return;
    ctx.mostrarJanela();
    const w = ctx.janela();
    if (w && !w.isDestroyed()) w.webContents.send('hud:conta', id);
  });
  ipcMain.on('hud:janela', (e) => { if (deHud(e)) ctx.mostrarJanela(); });

  if ((ctx.getConfig().hud || {}).aberto) abrir();
}

function idioma(lang) {
  if (vivo()) hud.webContents.send('hud:idioma', lang);
}

function parar() {
  if (vivo()) { guardar(true); hud.destroy(); }
}

module.exports = { iniciar, alternar, aberto, parar, idioma };
