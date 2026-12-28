'use strict';

const {
  app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, webContents, session, screen, net, shell, dialog, clipboard, powerSaveBlocker, Notification,
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

// ---------------------------------------------------------------------------
// Configuração persistente (config.json na pasta de dados do app)
// ---------------------------------------------------------------------------

const PARTITION_PREFIX = 'persist:painel-';
const PRECO_PARTITION = 'persist:precificador';
const PRECO_URL = 'https://briaoale.github.io/tools/precificador-pokemon/';

const DEFAULT_CONFIG = {
  panels: [],
  games: [],
  gamesSeeded: false,
  selectedGame: 'all',
  sidebarCollapsed: false,
  layout: { auto: true, cols: 2, rows: 2 },
  page: 0,
  globalMuted: false,
  trayHintShown: false,
  settings: {
    semSuspender: true,
    closeToTray: true,
    startInTray: false,
    launchAtStartup: false,
    keepRunningInBackground: true,
    gameLite: true,
    ecoWhenHidden: true,
    ecoOffscreen: true,
    ecoRate: 4,
    hardwareAcceleration: true,
    liteMode: false,
    litePause: true,
    ramAuto: true,
  },
  window: { width: 1400, height: 900, maximized: false },
};

// Pasta de dados: a padrão do Windows, ou a pasta "dados" ao lado do .exe (modo
// portátil, ver portable.js). Para testes: MULTIIDLE_DATA aponta para outra pasta.
const portable = require('./portable');
const icone = require('./icone');
const lite = require('./lite');
const extensions = require('./extensions');
const ronin = require('./ronin');
const votelogin = require('./votelogin');
const loginfora = require('./loginfora');
const linkfora = require('./linkfora');
const ramauto = require('./ramauto');
const icones = require('./icones');
const huntdata = require('./huntdata');
const dataio = require('./dataio');
const updater = require('./updater');
const celular = require('./celular');
const uso = require('./uso');
const hud = require('./hud');
const navtrava = require('./navtrava');
const desenho = require('./desenho');
portable.setup(app);
const DEBUG = !!process.env.MULTIIDLE_DEBUG;

// Links da aba Apoiar. Cartão (Mercado Pago): vazio = o cartão não aparece.
const APOIO_LINKS = {
  cartao: 'https://link.mercadopago.com.br/grindeck',
  github: 'https://github.com/MarcosPauloLG/grindeck',
};

const configPath = path.join(app.getPath('userData'), 'config.json');

function loadConfig() {
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    return {
      ...DEFAULT_CONFIG,
      ...raw,
      layout: { ...DEFAULT_CONFIG.layout, ...(raw.layout || {}) },
      layouts: raw.layouts && typeof raw.layouts === 'object' && !Array.isArray(raw.layouts) ? raw.layouts : {},
      settings: { ...DEFAULT_CONFIG.settings, ...(raw.settings || {}) },
      window: { ...DEFAULT_CONFIG.window, ...(raw.window || {}) },
      panels: Array.isArray(raw.panels) ? raw.panels : [],
      games: Array.isArray(raw.games) ? raw.games : [],
    };
  } catch {
    return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  }
}

let config = loadConfig();
let saveTimer = null;

function saveConfigSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveConfigNow, 400);
}

function saveConfigNow() {
  clearTimeout(saveTimer);
  try {
    fs.mkdirSync(path.dirname(configPath), { recursive: true });
    const tmp = `${configPath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(config, null, 2));
    fs.renameSync(tmp, configPath);
  } catch (err) {
    console.error('Falha ao salvar a configuração:', err);
  }
}

// Precisa ser decidido antes do app ficar pronto.
// Modo LITE também desliga a aceleração de vídeo: economiza ~400 MB de RAM.
if (!config.settings.hardwareAcceleration || config.settings.liteMode) app.disableHardwareAcceleration();

// ---------------------------------------------------------------------------
// Ícone gerado em código (engrenagem com as 4 contas, ver src/icone.js)
// ---------------------------------------------------------------------------

function makeIcon(size) {
  // Desenho em src/icone.js (o mesmo do build/icon.ico). O bitmap do Electron é BGRA pré-multiplicado.
  const buf = icone.pixels(size, { bgra: true });
  for (let i = 0; i < buf.length; i += 4) {
    const a = buf[i + 3] / 255;
    buf[i] = Math.round(buf[i] * a); buf[i + 1] = Math.round(buf[i + 1] * a); buf[i + 2] = Math.round(buf[i + 2] * a);
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

// ---------------------------------------------------------------------------
// Janela principal e bandeja
// ---------------------------------------------------------------------------

let win = null;
let tray = null;
let isQuitting = false;
let appIcon = null;

function boundsAreVisible(b) {
  if (typeof b.x !== 'number' || typeof b.y !== 'number') return false;
  return screen.getAllDisplays().some(({ workArea: a }) => (
    b.x + 100 > a.x && b.x < a.x + a.width - 100 && b.y >= a.y - 10 && b.y < a.y + a.height - 100
  ));
}

function createWindow() {
  const w = config.window;
  const opts = {
    width: w.width || 1400,
    height: w.height || 900,
    minWidth: 640,
    minHeight: 420,
    backgroundColor: '#0e1016',
    title: 'Grindeck',
    icon: appIcon,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      backgroundThrottling: false,
    },
  };
  if (boundsAreVisible(w)) { opts.x = w.x; opts.y = w.y; }

  win = new BrowserWindow(opts);
  win.removeMenu();
  if (w.maximized) win.maximize();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  if (DEBUG) {
    win.webContents.on('console-message', (e) => console.log(`[ui:${e.level}] ${e.message}`));
  }

  const startHidden = config.settings.startInTray || process.argv.includes('--hidden');
  win.once('ready-to-show', () => {
    if (!startHidden) win.show();
    notifyVisibility();
  });

  win.on('close', (e) => {
    rememberBounds();
    if (config.settings.closeToTray && !isQuitting) {
      e.preventDefault();
      hideWindow();
    }
  });

  for (const ev of ['show', 'hide', 'minimize', 'restore']) win.on(ev, notifyVisibility);
  for (const ev of ['resize', 'move', 'maximize', 'unmaximize']) win.on(ev, rememberBoundsSoon);

  win.on('closed', () => { win = null; });
}

let boundsTimer = null;
function rememberBoundsSoon() {
  clearTimeout(boundsTimer);
  boundsTimer = setTimeout(rememberBounds, 500);
}
function rememberBounds() {
  if (!win || win.isDestroyed() || win.isMinimized()) return;
  const maximized = win.isMaximized();
  const b = maximized ? { ...config.window } : win.getBounds();
  config.window = { width: b.width, height: b.height, x: b.x, y: b.y, maximized };
  saveConfigSoon();
}

function isWindowHidden() {
  return !win || win.isDestroyed() || !win.isVisible() || win.isMinimized();
}

function notifyVisibility() {
  send('app:visibility', { hidden: isWindowHidden() });
  refreshTrayMenu();
}

function showWindow() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function hideWindow() {
  if (!win) return;
  win.hide();
  if (!config.trayHintShown && tray) {
    tray.displayBalloon({
      iconType: 'info',
      title: 'O Grindeck continua rodando',
      content: 'Os jogos seguem ativos na bandeja. Clique no ícone para abrir de novo.',
    });
    config.trayHintShown = true;
    saveConfigSoon();
  }
}

function toggleWindow() {
  if (isWindowHidden()) showWindow(); else hideWindow();
}

// Internet: a cada 30 s tenta falar com os sites dos jogos e com o GitHub (nada
// de serviço novo). Duas falhas seguidas = caiu; a primeira resposta = voltou.
function iniciarMonitorNet() {
  let falhas = 0; let foraDesde = 0;
  const alvos = () => {
    const hosts = new Set(['https://github.com/']);
    for (const g of config.games || []) { try { const u = new URL(g.url); if (u.protocol === 'https:') hosts.add(`${u.origin}/`); } catch { /* ignora */ } }
    return [...hosts].slice(0, 4);
  };
  const tenta = (u) => net.fetch(u, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) }).then(() => true, () => false);
  const conferir = async () => {
    const ok = (await Promise.all(alvos().map(tenta))).some(Boolean);
    if (ok) {
      if (foraDesde) { send('net:status', { online: true, foraMs: Date.now() - foraDesde }); foraDesde = 0; }
      falhas = 0;
    } else if (++falhas === 2) {
      foraDesde = Date.now() - 30000;
      send('net:status', { online: false });
    }
  };
  setInterval(conferir, 30000);
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

function createTray() {
  tray = new Tray(makeIcon(32).resize({ width: 16, height: 16 }));
  tray.setToolTip('Grindeck');
  tray.on('click', toggleWindow);
  refreshTrayMenu();
}

// Textos da bandeja em inglês e espanhol (o resto do app troca na própria tela).
const TRAY_TXT = {
  en: { 'Mostrar janela': 'Show window', 'Ocultar janela': 'Hide window', 'Mutar tudo': 'Mute all', 'Modo eco em todas': 'Eco mode on all', 'Pausar todas': 'Pause all', 'Voltar todas ao normal': 'All back to normal', 'Recarregar todas': 'Reload all', 'Mini-HUD (resumo por cima)': 'Mini-HUD (always-on-top summary)', 'Sair do Grindeck': 'Quit Grindeck', conta: 'account', contas: 'accounts' },
  es: { 'Mostrar janela': 'Mostrar ventana', 'Ocultar janela': 'Ocultar ventana', 'Mutar tudo': 'Silenciar todo', 'Modo eco em todas': 'Modo eco en todas', 'Pausar todas': 'Pausar todas', 'Voltar todas ao normal': 'Todas a normal', 'Recarregar todas': 'Recargar todas', 'Mini-HUD (resumo por cima)': 'Mini-HUD (resumen encima)', 'Sair do Grindeck': 'Salir de Grindeck', conta: 'cuenta', contas: 'cuentas' },
};
const trT = (s) => ((TRAY_TXT[config.settings && config.settings.idioma] || {})[s]) || s;

function refreshTrayMenu() {
  if (!tray) return;
  const count = config.panels.length;
  tray.setToolTip(`Grindeck — ${count} ${trT(count === 1 ? 'conta' : 'contas')}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: trT(isWindowHidden() ? 'Mostrar janela' : 'Ocultar janela'), click: toggleWindow },
    { type: 'separator' },
    {
      label: trT('Mutar tudo'),
      type: 'checkbox',
      checked: !!config.globalMuted,
      click: (item) => send('tray:command', { cmd: 'mute-all', value: item.checked }),
    },
    { label: trT('Modo eco em todas'), click: () => send('tray:command', { cmd: 'cpu-all', value: 'eco' }) },
    { label: trT('Pausar todas'), click: () => send('tray:command', { cmd: 'cpu-all', value: 'frozen' }) },
    { label: trT('Voltar todas ao normal'), click: () => send('tray:command', { cmd: 'cpu-all', value: 'normal' }) },
    { label: trT('Recarregar todas'), click: () => send('tray:command', { cmd: 'reload-all' }) },
    { type: 'separator' },
    { label: trT('Mini-HUD (resumo por cima)'), type: 'checkbox', checked: hud.aberto(), click: () => hud.alternar() },
    { type: 'separator' },
    { label: trT('Sair do Grindeck'), click: quitApp },
  ]));
}

function quitApp() {
  isQuitting = true;
  app.quit();
}

// ---------------------------------------------------------------------------
// Painéis (webviews): segurança, pop-ups de login e atalhos
// ---------------------------------------------------------------------------

function isPanelPartition(p) {
  return typeof p === 'string' && p.startsWith(PARTITION_PREFIX) && p.length < 80;
}

function guestContents() {
  return webContents.getAllWebContents().filter((wc) => !wc.isDestroyed() && wc.getType() === 'webview');
}

function applyBackgroundThrottling() {
  const allow = !config.settings.keepRunningInBackground;
  for (const wc of guestContents()) wc.setBackgroundThrottling(allow);
}

// Alguns jogos (PokeHunt, Huntera) pedem para manter a tela ligada enquanto caçam, e aí os monitores
// não desligam de noite. Esse pedido é recusado em todas as contas; os outros seguem aceitos, como antes.
app.on('session-created', (s) => {
  s.setPermissionRequestHandler((_wc, permissao, responder) => responder(permissao !== 'screen-wake-lock'));
});

app.on('web-contents-created', (_e, contents) => {
  contents.on('will-attach-webview', (event, webPreferences, params) => {
    // Só o nosso script de início (escuta o PokeIdle para o Guia de hunt);
    // qualquer outro preload pedido pela página é descartado.
    webPreferences.preload = path.join(__dirname, 'game-preload.js');
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    webPreferences.backgroundThrottling = !config.settings.keepRunningInBackground;
    const srcOk = /^https?:\/\//i.test(params.src || '') || params.src === 'about:blank';
    // Aba Precificar (PokeIdle): sessão própria, só a página do precificador.
    if (params.partition === PRECO_PARTITION) {
      if (!String(params.src || '').startsWith(PRECO_URL)) event.preventDefault();
      return;
    }
    if (!isPanelPartition(params.partition) || !srcOk) { event.preventDefault(); return; }
    // Conta nova: carrega as extensões na sessão dela.
    extensions.loadInto(params.partition).catch(() => {});
  });

  if (contents.getType() !== 'webview') return;

  // Trava de navegação: o painel só abre o site do jogo, logins conhecidos e o que o dono liberou.
  linkfora.vigiar(contents); // antes da trava: a janela vazia de um link vai para o navegador
  navtrava.vigiar(contents);
  loginfora.vigiar(contents);

  // Pop-ups (login com Google, Discord etc.) abrem numa janela própria que
  // herda a sessão do painel, então o login fica nessa conta.
  contents.setWindowOpenHandler(({ url, disposition }) => {
    const janela = { width: 1000, height: 760, autoHideMenuBar: true, icon: appIcon, backgroundColor: '#ffffff' };
    if (linkfora.querVazia(contents, url)) return { action: 'allow', overrideBrowserWindowOptions: { ...janela, show: false } };
    if (!/^https?:\/\//i.test(url)) return { action: 'deny' };
    // Login com o Google: abre no navegador da pessoa; a janela daqui nem aparece.
    if (loginfora.quer(contents, url)) return { action: 'allow', overrideBrowserWindowOptions: { show: false, width: 300, height: 200 } };
    // Link clicado no jogo (votação, Discord, wiki…): navegador da pessoa, no perfil da conta.
    if (linkfora.quer(contents, url, disposition)) return { action: 'deny' };
    if (!navtrava.podeAbrir(contents, url)) return { action: 'deny' };
    return {
      action: 'allow',
      overrideBrowserWindowOptions: janela,
    };
  });

  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = (input.key || '').toLowerCase();
    if (key === 'f5' || (input.control && key === 'r')) {
      event.preventDefault();
      if (input.control && key === 'f5') contents.reloadIgnoringCache(); else contents.reload();
    } else if (key === 'f12') {
      event.preventDefault();
      contents.openDevTools({ mode: 'detach' });
    }
  });
});

// ---------------------------------------------------------------------------
// Economia de CPU por painel (via protocolo de depuração do Chromium)
//   normal  -> sem limite
//   eco     -> CPU limitada (a página roda N vezes mais devagar)
//   frozen  -> o JavaScript da página fica parado até retomar
// Vale também para os iframes (muitos jogos rodam dentro de um), que o
// Chromium trata como alvos separados: o depurador se anexa a cada um.
// ---------------------------------------------------------------------------

const cpuState = new Map(); // id do webContents -> { sessions, mode, throttle }
const AUTO_ATTACH = { autoAttach: true, waitForDebuggerOnStart: false, flatten: true };

function cpuStateFor(wc) {
  const existing = cpuState.get(wc.id);
  if (existing && wc.debugger.isAttached()) return existing;

  const dbg = wc.debugger;
  if (!dbg.isAttached()) dbg.attach('1.3');
  const st = { sessions: new Set(), mode: 'normal', throttle: 1 };
  cpuState.set(wc.id, st);

  dbg.on('message', (_e, method, params) => {
    if (method === 'Target.attachedToTarget') {
      st.sessions.add(params.sessionId);
      dbg.sendCommand('Target.setAutoAttach', AUTO_ATTACH, params.sessionId).catch(() => {});
      applyCpuToTarget(wc, st, params.sessionId);
    } else if (method === 'Target.detachedFromTarget') {
      st.sessions.delete(params.sessionId);
    }
  });
  dbg.on('detach', () => cpuState.delete(wc.id));
  wc.once('destroyed', () => cpuState.delete(wc.id));
  dbg.sendCommand('Target.setAutoAttach', AUTO_ATTACH).catch(() => {});
  return st;
}

async function applyCpuToTarget(wc, st, sessionId) {
  const send = (method, params = {}) => wc.debugger.sendCommand(method, params, sessionId);
  await send('Emulation.setCPUThrottlingRate', { rate: st.throttle }).catch(() => {});
  if (st.mode === 'frozen') {
    await send('Debugger.enable').catch(() => {});
    await send('Debugger.pause').catch(() => {});
  } else {
    await send('Debugger.resume').catch(() => {});
    await send('Debugger.disable').catch(() => {});
  }
}

async function setCpuMode(wc, mode, rate, leve) {
  // Eco e Normal não usam a limitação de CPU do DevTools: no Windows ela mesma
  // gasta CPU (pausa e retoma o jogo o tempo todo). Medido com 11 jogos: 69% da
  // máquina com ela, 27% sem. O Eco deixa o Chromium economizar o painel
  // escondido (como numa aba de fundo); o depurador só é usado para Pausar.
  // "leve" (jogos que o app não conhece): em vez de tratar como aba de fundo, só o
  // desenho fica lento (um quadro a cada "leve" ms); o resto do jogo segue na velocidade
  // normal (desenho.js).
  if (mode !== 'frozen') {
    wc.setBackgroundThrottling((mode === 'eco' && !leve) || !config.settings.keepRunningInBackground);
    const old = cpuState.get(wc.id);
    if (!old) { desenho.aplicar(wc, leve); return { ok: true }; }
    old.mode = 'normal';
    old.throttle = 1;
    old.queue = (old.queue || Promise.resolve())
      .then(() => Promise.all([undefined, ...old.sessions].map((sid) => applyCpuToTarget(wc, old, sid))))
      .catch(() => {});
    await old.queue;
    cpuState.delete(wc.id);
    try { if (wc.debugger.isAttached()) wc.debugger.detach(); } catch { /* já saiu */ }
    desenho.aplicar(wc, leve);
    return { ok: true };
  }
  let st;
  try {
    st = cpuStateFor(wc);
  } catch (err) {
    return { ok: false, error: `Não foi possível controlar a CPU: ${err.message}` };
  }
  st.mode = mode;
  st.throttle = mode === 'eco' ? Math.min(Math.max(Number(rate) || 4, 2), 30) : 1;
  // Uma mudança por vez: cliques rápidos (Eco → Pausado → Normal) não se
  // misturam, e a última escolha é sempre a que vale no fim.
  st.queue = (st.queue || Promise.resolve())
    .then(() => Promise.all([undefined, ...st.sessions].map((sid) => applyCpuToTarget(wc, st, sid))))
    .catch(() => {});
  await st.queue;
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Liberar RAM
// ---------------------------------------------------------------------------

const somaRamMB = () => Math.round(app.getAppMetrics().reduce((t, m) => t + ramauto.memKB(m), 0) / 1024);
let liberando = null;

async function recolherLixo(wc) {
  if (wc.isDestroyed() || cpuState.has(wc.id)) return; // pausada: o depurador já é dela
  const dbg = wc.debugger;
  if (dbg.isAttached()) return; // DevTools aberto
  try {
    dbg.attach('1.3');
    await Promise.race([dbg.sendCommand('HeapProfiler.collectGarbage'), new Promise((r) => setTimeout(r, 3000))]);
  } catch { /* segue */ }
  try { if (dbg.isAttached() && !cpuState.has(wc.id)) dbg.detach(); } catch { /* já saiu */ }
}

function devolverPaginas(pids) {
  const lista = pids.filter((n) => Number.isInteger(n) && n > 0).join(',');
  if (process.platform !== 'win32' || !lista) return Promise.resolve();
  const ps = 'Add-Type -Name W -Namespace GD -MemberDefinition \'[DllImport("psapi.dll")] public static extern bool EmptyWorkingSet(IntPtr h);\';'
    + `foreach($i in @(${lista})){ try { $p = Get-Process -Id $i -ErrorAction Stop; [void][GD.W]::EmptyWorkingSet($p.Handle) } catch {} }`;
  return new Promise((resolve) => {
    require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps],
      { windowsHide: true, timeout: 20000 }, () => resolve());
  });
}

function liberarRam() {
  if (liberando) return liberando;
  liberando = (async () => {
    const antes = somaRamMB();
    const alvos = webContents.getAllWebContents().filter((wc) => !wc.isDestroyed());
    await Promise.all(alvos.map(recolherLixo));
    await devolverPaginas(app.getAppMetrics().map((m) => m.pid));
    await new Promise((r) => setTimeout(r, 600));
    return { antes, depois: somaRamMB() };
  })().finally(() => { liberando = null; });
  return liberando;
}

// ---------------------------------------------------------------------------
// IPC com a interface
// ---------------------------------------------------------------------------

// Janela do navegador da pessoa: metade da largura da tela onde está o Grindeck, no centro.
function meiaTela() {
  const wa = (win && !win.isDestroyed() ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay()).workArea;
  const width = Math.round(wa.width / 2);
  const height = Math.round(wa.height * 0.85);
  return { width, height, x: Math.round(wa.x + (wa.width - width) / 2), y: Math.round(wa.y + (wa.height - height) / 2) };
}

function fromMainWindow(event) {
  return win && !win.isDestroyed() && event.sender === win.webContents;
}

function guestById(id) {
  const wc = webContents.fromId(Number(id));
  return wc && !wc.isDestroyed() && wc.getType() === 'webview' ? wc : null;
}

function registerIpc() {
  ramauto.iniciar({ janela: () => win, ligado: () => config.settings.ramAuto !== false, devolver: devolverPaginas, ocupado: () => !!liberando });
  ipcMain.handle('config:get', (e) => (fromMainWindow(e) ? config : null));

  // Extensões do Chrome
  const panelParts = () => (config.panels || []).map((p) => p.partition).filter(isPanelPartition);
  const extDo = async (e, fn) => {
    if (!fromMainWindow(e)) return { ok: false, error: 'negado' };
    try { const r = await fn(); await extensions.loadAll(panelParts()); return { ok: true, added: r || null, list: extensions.view() }; }
    catch (err) { return { ok: false, error: String(err.message || err), list: extensions.view() }; }
  };
  ipcMain.handle('ext:list', (e) => (fromMainWindow(e) ? extensions.view() : []));
  ipcMain.handle('ext:add-store', (e, link) => extDo(e, () => extensions.addFromStore(link)));
  ipcMain.handle('ext:add-folder', (e) => extDo(e, async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Pasta da extensão (com manifest.json)', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    return extensions.addFolder(r.filePaths[0]);
  }));
  ipcMain.handle('ext:remove', (e, key) => extDo(e, () => extensions.remove(String(key))));
  ipcMain.handle('ext:toggle', (e, key, on) => extDo(e, () => extensions.setOn(String(key), !!on, panelParts())));
  ipcMain.handle('ext:toggle-conta', (e, key, partition, on) => extDo(e, async () => {
    if (!panelParts().includes(partition)) throw new Error('conta não encontrada');
    await extensions.setOnFor(String(key), partition, !!on);
  }));
  // Ronin Wallet: instala a oficial da loja e abre a janela da carteira de uma conta.
  ipcMain.handle('ronin:instalar', (e) => extDo(e, () => extensions.addFromStore(ronin.LOJA)));
  ipcMain.handle('ronin:abrir', (e, partition) => extDo(e, () => {
    if (!panelParts().includes(partition)) throw new Error('conta não encontrada');
    extensions.abrirCarteira(partition);
  }));

  ipcMain.on('config:save', (e, data) => {
    if (!fromMainWindow(e) || !data || typeof data !== 'object') return;
    const prevSettings = config.settings;
    for (const key of ['panels', 'games', 'gamesSeeded', 'selectedGame', 'sidebarCollapsed', 'layout', 'layouts', 'destaques', 'page', 'globalMuted']) {
      if (key in data) config[key] = data[key];
    }
    if (data.settings) config.settings = { ...config.settings, ...data.settings };

    if (prevSettings.keepRunningInBackground !== config.settings.keepRunningInBackground) {
      applyBackgroundThrottling();
    }
    if (prevSettings.launchAtStartup !== config.settings.launchAtStartup && app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: !!config.settings.launchAtStartup, args: ['--hidden'] });
    }
    saveConfigSoon();
    refreshTrayMenu();
  });

  ipcMain.handle('panel:cpu', async (e, { wcId, mode, rate, leve }) => {
    if (!fromMainWindow(e)) return { ok: false };
    const wc = guestById(wcId);
    if (!wc) return { ok: false, error: 'Painel não encontrado' };
    return setCpuMode(wc, ['eco', 'frozen'].includes(mode) ? mode : 'normal', rate, mode === 'eco' && leve ? Math.min(5000, Math.max(1000, Number(leve) || 1000)) : 0);
  });

  // Contas que saíram da lista mas ainda têm o login guardado na pasta (removidas antes
  // de existir "Contas salvas"). Diz de que site é cada uma pelo armazenamento local.
  ipcMain.handle('panel:orphans', async (e, { known, hosts }) => {
    if (!fromMainWindow(e) || !Array.isArray(known) || !Array.isArray(hosts)) return [];
    const dir = path.join(app.getPath('userData'), 'Partitions');
    const out = [];
    let names = [];
    try { names = fs.readdirSync(dir); } catch { return []; }
    for (const name of names) {
      const partition = 'persist:' + name;
      if (!isPanelPartition(partition) || known.includes(partition)) continue;
      const base = path.join(dir, name);
      if (!fs.existsSync(path.join(base, 'Network', 'Cookies'))) continue;
      let text = '';
      try {
        const ls = path.join(base, 'Local Storage', 'leveldb');
        for (const f of fs.readdirSync(ls)) {
          if (!/\.(log|ldb)$/.test(f)) continue;
          try { text += fs.readFileSync(path.join(ls, f), 'latin1'); } catch { /* arquivo em uso */ }
        }
      } catch { /* sem armazenamento */ }
      const host = hosts.find((h) => typeof h === 'string' && h && text.includes('_https://' + h));
      if (!host) continue;
      let mtime = 0;
      try { mtime = fs.statSync(base).mtimeMs; } catch { /* ignora */ }
      out.push({ partition, host, mtime });
    }
    return out;
  });

  ipcMain.handle('panel:clear-data', async (e, partition) => {
    if (!fromMainWindow(e) || !isPanelPartition(partition)) return false;
    const s = session.fromPartition(partition);
    await s.clearStorageData();
    await s.clearCache();
    return true;
  });

  ipcMain.handle('panel:devtools', (e, wcId) => {
    if (!fromMainWindow(e)) return;
    const wc = guestById(wcId);
    if (wc) wc.openDevTools({ mode: 'detach' });
  });

  // CPU e memória por painel, para mostrar no cabeçalho de cada um.
  // percentCPUUsage já vem em % do PC inteiro (todos os núcleos): não dividir por núcleos na tela.
  ipcMain.handle('app:metrics', (e) => {
    if (!fromMainWindow(e)) return null;
    const metrics = app.getAppMetrics();
    const byPid = new Map(metrics.map((m) => [m.pid, m]));
    const byWc = {};
    for (const wc of guestContents()) {
      const m = byPid.get(wc.getOSProcessId());
      if (m) {
        byWc[wc.id] = {
          cpu: m.cpu.percentCPUUsage,
          memMB: Math.round(ramauto.memKB(m) / 1024),
        };
      }
    }
    const total = metrics.reduce((acc, m) => ({
      cpu: acc.cpu + m.cpu.percentCPUUsage,
      memMB: acc.memMB + ramauto.memKB(m) / 1024,
    }), { cpu: 0, memMB: 0 });
    total.memMB = Math.round(total.memMB);
    return { total, byWc, sys: { free: os.freemem(), total: os.totalmem(), cores: os.cpus().length } };
  });

  // Liberar RAM: pede ao V8 de cada parte (janela e contas) para recolher o
  // lixo da memória e depois devolve ao Windows as páginas paradas de cada
  // processo do app (EmptyWorkingSet). Só mexe nos processos do próprio app.
  ipcMain.handle('app:free-ram', async (e) => {
    if (!fromMainWindow(e)) return null;
    return liberarRam();
  });

  ipcMain.handle('app:relaunch', (e) => {
    if (!fromMainWindow(e)) return;
    isQuitting = true;
    saveConfigNow();
    app.relaunch();
    app.exit(0);
  });

  // Pasta "dados": onde ficam contas e logins (copiar para levar a outro PC).
  // Atualização automática.
  ipcMain.handle('update:state', (e) => (fromMainWindow(e) ? updater.state() : null));
  ipcMain.handle('update:check', (e) => (fromMainWindow(e) ? updater.check() : null));
  ipcMain.handle('update:install', (e) => {
    if (!fromMainWindow(e)) return false;
    return updater.install(() => { isQuitting = true; saveConfigNow(); });
  });

  ipcMain.handle('app:data-info', (e) => (fromMainWindow(e) ? { dir: app.getPath('userData'), portable: portable.state.portable } : null));
  ipcMain.handle('app:open-data', async (e) => {
    if (!fromMainWindow(e)) return;
    saveConfigNow();
    const parts = (config.panels || []).map((p) => p.partition).filter(isPanelPartition);
    await Promise.race([portable.exportLogins(session, parts).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
    return shell.openPath(app.getPath('userData'));
  });

  // Exportar: copia a pasta "dados" (sem caches) + cópia dos logins para onde escolher.
  ipcMain.handle('app:data-export', async (e) => {
    if (!fromMainWindow(e)) return null;
    const dia = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
    const pick = await dialog.showSaveDialog(win, { title: 'Salvar os dados do Grindeck', buttonLabel: 'Salvar', defaultPath: path.join(app.getPath('desktop'), `Grindeck dados ${dia}`) });
    if (pick.canceled || !pick.filePath) return { ok: false, canceled: true };
    try {
      saveConfigNow();
      const parts = (config.panels || []).map((p) => p.partition).filter(isPanelPartition);
      const logins = await portable.collectLogins(session, parts);
      const r = await dataio.exportTo(app.getPath('userData'), pick.filePath, logins, portable.machineId(app));
      shell.showItemInFolder(path.join(r.dir, 'dados'));
      return { ok: true, ...r };
    } catch (err) { return { ok: false, why: err.message }; }
  });

  // Importar: escolhe uma pasta "dados"; ela entra no lugar da atual ao reiniciar.
  // Papel de parede: a imagem é copiada para a pasta dados (vai junto ao exportar).
  const WALL_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif' };
  const WALL_MAX = 20 * 1024 * 1024;
  const wallFile = () => {
    try {
      const f = fs.readdirSync(app.getPath('userData')).find((n) => /^papel-de-parede\.(png|jpe?g|jfif|webp|gif|bmp|avif)$/i.test(n));
      return f ? path.join(app.getPath('userData'), f) : null;
    } catch { return null; }
  };
  const wallData = () => {
    const f = wallFile();
    if (!f) return null;
    try {
      const buf = fs.readFileSync(f);
      if (buf.length > WALL_MAX) return null;
      return `data:${WALL_TYPES[path.extname(f).slice(1).toLowerCase()]};base64,${buf.toString('base64')}`;
    } catch { return null; }
  };
  ipcMain.handle('app:wallpaper-get', (e) => (fromMainWindow(e) ? wallData() : null));
  ipcMain.handle('app:wallpaper-pick', async (e) => {
    if (!fromMainWindow(e)) return null;
    const pick = await dialog.showOpenDialog(win, { title: 'Escolha a imagem do papel de parede', buttonLabel: 'Usar esta imagem', properties: ['openFile'], filters: [{ name: 'Imagens', extensions: Object.keys(WALL_TYPES) }] });
    if (pick.canceled || !pick.filePaths[0]) return { ok: false, canceled: true };
    const src = pick.filePaths[0];
    const ext = path.extname(src).slice(1).toLowerCase();
    if (!WALL_TYPES[ext]) return { ok: false, why: 'escolha uma imagem PNG, JPG, WEBP, GIF, BMP ou AVIF' };
    try {
      if (fs.statSync(src).size > WALL_MAX) return { ok: false, why: 'a imagem passa de 20 MB' };
      const old = wallFile();
      if (old) fs.rmSync(old, { force: true });
      fs.copyFileSync(src, path.join(app.getPath('userData'), `papel-de-parede.${ext}`));
      return { ok: true, data: wallData() };
    } catch (err) { return { ok: false, why: err.message }; }
  });
  ipcMain.handle('app:wallpaper-remove', (e) => {
    if (!fromMainWindow(e)) return null;
    const f = wallFile();
    if (f) fs.rmSync(f, { force: true });
    return { ok: true };
  });

  // Imagem de cada tema por elemento: dados/temas/<tema>.<ext> (vai junto ao exportar).
  const TEMAS_IMG = ['fogo', 'agua', 'planta', 'eletrico', 'gelo', 'aco'];
  const temaDir = () => path.join(app.getPath('userData'), 'temas');
  const temaFile = (t) => {
    if (!TEMAS_IMG.includes(t)) return null;
    try {
      const re = new RegExp(`^${t}\\.(png|jpe?g|jfif|webp|gif|bmp|avif)$`, 'i');
      const f = fs.readdirSync(temaDir()).find((n) => re.test(n));
      return f ? path.join(temaDir(), f) : null;
    } catch { return null; }
  };
  const temaData = (t) => {
    const f = temaFile(t);
    if (!f) return null;
    try {
      const buf = fs.readFileSync(f);
      if (buf.length > WALL_MAX) return null;
      return `data:${WALL_TYPES[path.extname(f).slice(1).toLowerCase()]};base64,${buf.toString('base64')}`;
    } catch { return null; }
  };
  ipcMain.handle('app:tema-img-get', (e, t) => (fromMainWindow(e) ? temaData(String(t)) : null));
  ipcMain.handle('app:tema-img-pick', async (e, t) => {
    if (!fromMainWindow(e) || !TEMAS_IMG.includes(String(t))) return null;
    const pick = await dialog.showOpenDialog(win, { title: 'Escolha a imagem deste tema', buttonLabel: 'Usar esta imagem', properties: ['openFile'], filters: [{ name: 'Imagens', extensions: Object.keys(WALL_TYPES) }] });
    if (pick.canceled || !pick.filePaths[0]) return { ok: false, canceled: true };
    const src = pick.filePaths[0];
    const ext = path.extname(src).slice(1).toLowerCase();
    if (!WALL_TYPES[ext]) return { ok: false, why: 'escolha uma imagem PNG, JPG, WEBP, GIF, BMP ou AVIF' };
    try {
      if (fs.statSync(src).size > WALL_MAX) return { ok: false, why: 'a imagem passa de 20 MB' };
      fs.mkdirSync(temaDir(), { recursive: true });
      const old = temaFile(String(t));
      if (old) fs.rmSync(old, { force: true });
      fs.copyFileSync(src, path.join(temaDir(), `${t}.${ext}`));
      return { ok: true, data: temaData(String(t)) };
    } catch (err) { return { ok: false, why: err.message }; }
  });
  ipcMain.handle('app:tema-img-remove', (e, t) => {
    if (!fromMainWindow(e)) return null;
    const f = temaFile(String(t));
    if (f) fs.rmSync(f, { force: true });
    return { ok: true };
  });

  ipcMain.handle('app:data-import', async (e) => {
    if (!fromMainWindow(e)) return null;
    const pick = await dialog.showOpenDialog(win, { title: 'Escolha a pasta dados para importar', buttonLabel: 'Importar esta pasta', properties: ['openDirectory'] });
    if (pick.canceled || !pick.filePaths[0]) return { ok: false, canceled: true };
    try { return await dataio.stageImport(app.getPath('userData'), pick.filePaths[0]); } catch (err) { return { ok: false, why: err.message }; }
  });

  ipcMain.handle('app:hide', (e) => { if (fromMainWindow(e)) hideWindow(); });


  // ---------- Lives: quem está no ar e registro de resgates ----------

  const validChannel = (c) => typeof c === 'string' && /^[a-z0-9_-]{2,40}$/.test(c);

  ipcMain.handle('lives:status', async (e, { twitch = [], kick = [] } = {}) => {
    if (!fromMainWindow(e)) return null;
    const out = { twitch: {}, kick: {} };
    const tw = [...new Set(twitch.filter(validChannel))].slice(0, 100);
    if (tw.length) {
      try {
        // Consulta pública (a mesma que o site usa para quem não está logado).
        const res = await net.fetch('https://gql.twitch.tv/gql', {
          method: 'POST',
          headers: { 'Client-Id': 'kimne78kx3ncx6brgo4mv6wki5h1ko', 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: `query{users(logins:${JSON.stringify(tw)}){login stream{id}}}` }),
        });
        const j = await res.json();
        for (const c of tw) out.twitch[c] = false;
        for (const u of (j.data && j.data.users) || []) if (u) out.twitch[u.login.toLowerCase()] = !!u.stream;
      } catch (err) {
        if (DEBUG) console.log('[lives] twitch status falhou:', err.message);
        for (const c of tw) out.twitch[c] = null;
      }
    }
    const kk = [...new Set(kick.filter(validChannel))].slice(0, 120);
    const ks = session.fromPartition('persist:lives-check');
    const conferir = async (c) => {
      try {
        const r = await ks.fetch(`https://kick.com/api/v2/channels/${c}`, { headers: { Accept: 'application/json' } });
        if (!r.ok) { out.kick[c] = r.status === 404 ? false : null; return; }
        const j = await r.json();
        out.kick[c] = !!(j.livestream && j.livestream.is_live !== false);
      } catch (err) {
        if (DEBUG) console.log('[lives] kick status falhou:', c, err.message);
        out.kick[c] = null;
      }
    };
    // De 25 em 25: as listas de vários jogos juntas passam de 50 canais.
    for (let i = 0; i < kk.length; i += 25) await Promise.all(kk.slice(i, i + 25).map(conferir));
    return out;
  });

  // Roda um script numa live. Pelo frame principal porque o executeJavaScript
  // comum espera a página "terminar de carregar", o que uma live nunca faz.
  ipcMain.handle('lives:exec', async (e, { wcId, code }) => {
    if (!fromMainWindow(e) || typeof code !== 'string') throw new Error('pedido inválido');
    const wc = guestById(wcId);
    if (!wc || !wc.mainFrame) throw new Error('live não encontrada');
    return wc.mainFrame.executeJavaScript(code, true);
  });

  const livesLogPath = path.join(app.getPath('userData'), 'lives.log');
  // Lives leves (sem página): ver src/lite.js
  ipcMain.handle('lite:sync', (e, list) => {
    if (!fromMainWindow(e) || !Array.isArray(list)) return 0;
    return lite.sync(list.filter((it) => it && isPanelPartition(it.partition)));
  });
  ipcMain.handle('lite:states', (e) => (fromMainWindow(e) ? lite.states() : null));
  ipcMain.handle('lite:refresh', (e, key) => (fromMainWindow(e) && typeof key === 'string' ? lite.refresh(key) : null));
  ipcMain.handle('lite:rewards', (e, key) => (fromMainWindow(e) && typeof key === 'string' ? lite.rewards(key) : []));

  ipcMain.handle('lives:log', (e, line) => {
    if (!fromMainWindow(e) || typeof line !== 'string') return;
    const stamp = new Date().toLocaleString('pt-BR');
    fs.appendFile(livesLogPath, `${stamp}  ${line.slice(0, 500)}\n`, () => {});
    if (DEBUG) console.log(`[lives] ${line}`);
  });
  ipcMain.handle('lives:read-log', (e) => {
    if (!fromMainWindow(e)) return '';
    try {
      const lines = fs.readFileSync(livesLogPath, 'utf8').trim().split('\n');
      return lines.slice(-400).reverse().join('\n');
    } catch { return ''; }
  });

  // Caçadas: dados públicos do Pokemoon/PokeAFK (ver src/huntdata.js).
  ipcMain.handle('app:clipboard-text', async (e) => {
    if (!fromMainWindow(e)) return '';
    // Nesta versão do Electron a leitura é assíncrona; com prazo, para a tela nunca ficar esperando.
    const t = await Promise.race([Promise.resolve(clipboard.readText()), new Promise((r) => setTimeout(() => r(''), 3000))]).catch(() => '');
    return String(t || '').slice(0, 20000);
  });

  ipcMain.handle('hunt:data', async (e, { game, force, partition }) => {
    if (!fromMainWindow(e)) return { ok: false, why: 'origem inválida' };
    const ses = isPanelPartition(partition) ? session.fromPartition(partition) : null;
    try { return { ok: true, data: await huntdata.load(String(game), !!force, ses) }; } catch (err) { return { ok: false, why: err.message }; }
  });

  // Votação no navegador padrão (ou Brave/Chrome/Edge) com um perfil por conta:
  // lá o login com Google funciona e fica guardado. A janela abre com metade
  // da largura da tela onde está o Grindeck, centralizada.
  ipcMain.handle('vote:browser-name', (e) => {
    if (!fromMainWindow(e)) return null;
    const b = votelogin.findBrowser();
    return b ? b.name : null;
  });
  ipcMain.handle('vote:open-browser', (e, { url, name, legacy }) => {
    if (!fromMainWindow(e)) return { ok: false, why: 'origem inválida' };
    return votelogin.open(app.getPath('userData'), name, url, legacy, meiaTela());
  });

  // Alertas: notificação do Windows (só texto; clique abre a janela).
  ipcMain.on('alerta:notificar', (e, titulo, texto) => {
    if (!fromMainWindow(e) || !Notification.isSupported()) return;
    if (win && win.isVisible() && win.isFocused()) return; // com o app na frente, basta o aviso na tela
    const n = new Notification({ title: String(titulo || 'Grindeck').slice(0, 80), body: String(texto || '').slice(0, 250), silent: true });
    n.on('click', () => showWindow());
    n.show();
  });

  // Não deixar o Windows suspender enquanto alguma conta farma (a tela pode apagar).
  let acordadoId = null;
  ipcMain.on('app:acordado', (e, farmando) => {
    if (!fromMainWindow(e)) return;
    const querer = !!farmando && config.settings.semSuspender !== false;
    if (querer && acordadoId === null) acordadoId = powerSaveBlocker.start('prevent-app-suspension');
    else if (!querer && acordadoId !== null) { powerSaveBlocker.stop(acordadoId); acordadoId = null; }
  });
  ipcMain.handle('app:acordado-estado', (e) => (fromMainWindow(e) ? acordadoId !== null && powerSaveBlocker.isStarted(acordadoId) : null));

  ipcMain.on('app:idioma', (e, lang) => {
    if (!fromMainWindow(e) || !['pt', 'en', 'es'].includes(lang)) return;
    config.settings = { ...config.settings, idioma: lang };
    refreshTrayMenu();
    hud.idioma(lang);
  });

  // Aviso do espelho: a regra do PokeIdle, no navegador da pessoa.
  ipcMain.handle('regra:pokeidle', (e) => { if (fromMainWindow(e)) shell.openExternal('https://pokeidle.io/termos#conduta'); });

  // Apoiar: só abre no navegador os links fixos daqui (nada vindo da página).
  ipcMain.handle('apoio:links', (e) => (fromMainWindow(e) ? Object.keys(APOIO_LINKS).filter((k) => APOIO_LINKS[k]) : []));
  ipcMain.handle('apoio:abrir', (e, nome) => {
    if (!fromMainWindow(e) || !Object.prototype.hasOwnProperty.call(APOIO_LINKS, nome) || !APOIO_LINKS[nome]) return false;
    shell.openExternal(APOIO_LINKS[nome]);
    return true;
  });

  // Janela avulsa (ex.: site de votação) usando o login de uma conta.
  ipcMain.handle('app:open-window', (e, { url, partition, opts }) => {
    if (!fromMainWindow(e) || !/^https?:\/\//i.test(String(url || ''))) return false;
    const o = opts && typeof opts === 'object' ? opts : {};
    // Várias janelas de uma vez (ex.: "Seguir lives"): uma um pouco abaixo da outra.
    const step = Math.max(0, Math.min(20, Number(o.offset) || 0)) * 32;
    const w = new BrowserWindow({
      width: 1100,
      height: 800,
      ...(step ? { x: 80 + step, y: 60 + step } : {}),
      autoHideMenuBar: true,
      icon: appIcon,
      backgroundColor: '#ffffff',
      webPreferences: {
        partition: isPanelPartition(partition) ? partition : 'persist:votacao',
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    w.removeMenu();
    if (o.muted) w.webContents.setAudioMuted(true);
    w.loadURL(url);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Ciclo de vida
// ---------------------------------------------------------------------------

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWindow);

  app.whenReady().then(async () => {
    // Rodando do código, usa outra identificação: o Electron cria um atalho próprio no Menu Iniciar e,
    // com a mesma, o Windows mostrava o ícone do Electron na barra de tarefas do Grindeck instalado.
    app.setAppUserModelId(app.isPackaged ? 'com.multiidle.app' : 'com.multiidle.dev');
    // Alguns sites bloqueiam o "Electron" no user agent; apresenta-se como Chrome.
    app.userAgentFallback = app.userAgentFallback
      .replace(/\sElectron\/\S+/i, '')
      .replace(/\s(?:multiidle|grindeck)[\w-]*\/\S+/i, ''); // o nome do app (também "GrindeckExperimental/…" e o antigo MultiIdle)

    appIcon = makeIcon(64);
    // Modo portátil: restaura os logins se a pasta veio de outro PC (antes de abrir os painéis).
    const panelPartitions = () => (config.panels || []).map((p) => p.partition).filter(isPanelPartition);
    const port = await portable.afterReady(session, panelPartitions).catch((err) => { console.warn('[portátil]', err); return portable.state; });
    if (DEBUG && port.portable) console.log(`[portátil] pasta=${port.dir} outroPC=${port.newMachine} logins restaurados=${port.imported}`);
    lite.init((p) => session.fromPartition(p));
    // Extensões do Chrome: carregadas nas contas antes de abrir os painéis.
    extensions.init({ getConfig: () => config, save: saveConfigSoon, fromPartition: (p) => session.fromPartition(p) });
    ronin.iniciar({ janela: () => win, icone: () => appIcon, nomeDaConta: (part) => ((config.panels || []).find((p) => p.partition === part) || {}).name || '' });
    await extensions.loadAll(panelPartitions()).catch((err) => console.warn('[extensões]', err));
    registerIpc();
    navtrava.iniciar({ getConfig: () => config, janela: () => win, ehJanela: fromMainWindow });
    icones.iniciar({ ehJanela: fromMainWindow });
    loginfora.iniciar({ painelDe: navtrava.painelDe, janela: () => win, ehJanela: fromMainWindow, tamanho: meiaTela });
    linkfora.iniciar({ janela: () => win });
    celular.iniciar({ janela: () => win, ehJanela: fromMainWindow, getConfig: () => config, navtrava });
    uso.iniciar({ ehJanela: fromMainWindow, getConfig: () => config, save: saveConfigSoon });
    createTray();
    createWindow();
    hud.iniciar({ janela: () => win, ehJanela: fromMainWindow, getConfig: () => config, save: saveConfigSoon, icon: () => appIcon, mostrarJanela: showWindow, mudou: refreshTrayMenu });
    updater.init((s) => send('update:status', s));
    iniciarMonitorNet();
    if (process.env.MULTIIDLE_SELFTEST) {
      require(process.env.MULTIIDLE_SELFTEST)({ win, tray, quit: quitApp });
    }
  });

  let loginsSaved = false;
  app.on('before-quit', (e) => {
    hud.parar();
    lite.stopAll();
    celular.parar();
    uso.parar();
    isQuitting = true;
    rememberBounds();
    saveConfigNow();
    // Modo portátil: guarda a cópia dos logins antes de sair.
    if (portable.state.portable && !loginsSaved) {
      e.preventDefault();
      loginsSaved = true;
      const parts = (config.panels || []).map((p) => p.partition).filter(isPanelPartition);
      Promise.race([portable.exportLogins(session, parts), new Promise((r) => setTimeout(r, 4000))])
        .catch(() => {}).finally(() => app.quit());
    }
  });

  app.on('window-all-closed', () => {
    if (!config.settings.closeToTray) app.quit();
  });
}
