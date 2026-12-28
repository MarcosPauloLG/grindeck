'use strict';
// Completa as funções do Chrome que o Electron não tem e a Ronin Wallet usa (janelas, abrir aba e
// painel lateral). Roda no processo de fundo da extensão e nas janelas da carteira, antes do código
// dela. Em qualquer outra página não faz nada. Não lê nem guarda nada da carteira.
const { contextBridge, ipcRenderer } = require('electron');

const ORIGEM = 'chrome-extension://fnjhmkhhmkbjkkabndcnnogagogbneec/';
const pedir = (op, ...args) => ipcRenderer.invoke('ronin:api', op, args);

contextBridge.executeInMainWorld({
  func: (origem, ponte) => {
    if (!String(globalThis.location && globalThis.location.href).startsWith(origem)) return;
    // Aceita tanto promessa quanto a função de retorno no fim, como o Chrome.
    const fn = (op) => (...a) => {
      const volta = typeof a[a.length - 1] === 'function' ? a.pop() : null;
      const p = ponte(op, ...a.map((x) => (x === undefined ? null : x)));
      if (!volta) return p;
      p.then((r) => volta(r), () => volta());
      return undefined;
    };
    const evento = () => ({ addListener() {}, removeListener() {}, hasListener: () => false, hasListeners: () => false });
    const por = (alvo, nome, valor) => { try { Object.defineProperty(alvo, nome, { value: valor, configurable: true, enumerable: true, writable: true }); } catch { /* já existe e não deixa trocar */ } };

    // O Chromium novo tem os dois nomes, "chrome" e "browser", e a extensão usa ambos.
    for (const c of new Set([globalThis.chrome, globalThis.browser])) {
      if (!c) continue;
      if (!c.windows) {
        por(c, 'windows', {
          WINDOW_ID_NONE: -1, WINDOW_ID_CURRENT: -2,
          getCurrent: fn('janela.atual'), getLastFocused: fn('janela.atual'), get: fn('janela.ver'), getAll: fn('janela.todas'),
          create: fn('janela.criar'), update: fn('janela.mudar'), remove: fn('janela.fechar'),
          onCreated: evento(), onRemoved: evento(), onFocusChanged: evento(),
        });
      }
      if (!c.sidePanel) {
        por(c, 'sidePanel', {
          getPanelBehavior: fn('lateral.modo'), setPanelBehavior: fn('lateral.nada'), setOptions: fn('lateral.nada'),
          open: fn('lateral.abrir'),
        });
      }
      if (c.tabs) {
        if (!c.tabs.create) por(c.tabs, 'create', fn('aba.criar'));
        if (!c.tabs.remove) por(c.tabs, 'remove', fn('aba.fechar'));
        if (!c.tabs.getCurrent) por(c.tabs, 'getCurrent', fn('aba.atual'));
        // O Electron não diz em que janela a aba está: preenche.
        const original = c.tabs.query.bind(c.tabs);
        por(c.tabs, 'query', (filtro, volta) => {
          const p = original(filtro || {}).then(async (abas) => {
            const onde = await ponte('aba.janelas', abas.map((t) => t.id)).catch(() => null);
            return onde ? abas.map((t, i) => ({ ...t, windowId: onde[i] })) : abas;
          });
          if (typeof volta !== 'function') return p;
          p.then((r) => volta(r), () => volta([]));
          return undefined;
        });
      }
    }
    // Processo de fundo: avisa quando a extensão já registrou o script que o jogo enxerga.
    const c = globalThis.chrome;
    if (typeof ServiceWorkerGlobalScope === 'undefined' || !c || !c.scripting) return;
    let vezes = 0;
    const olhar = async () => {
      const l = await c.scripting.getRegisteredContentScripts().catch(() => []);
      if (l.some((s) => s.id === 'inpage')) ponte('pronta');
      else if (++vezes < 80) setTimeout(olhar, 100);
    };
    setTimeout(olhar, 50);
  },
  args: [ORIGEM, pedir],
});
