'use strict';

// Roda no começo de cada página dos painéis. Só faz algo no PokeIdle:
// guarda a conexão do jogo com o servidor e o estado da conta (ouro, bolas,
// itens), para a compra automática saber o que falta e mandar a compra.
// Não muda nada no jogo; só escuta as mensagens que já chegam.
const { contextBridge } = require('electron');

function pokeidleHook() {
  if (location.hostname !== 'pokeidle.io' || window.__multiidlePoke) return;
  const Native = window.WebSocket;
  const h = { ws: null, eu: null, bolas: [], at: 0 };
  Object.defineProperty(window, '__multiidlePoke', { value: h });
  function feed(ev) {
    let m;
    try { m = JSON.parse(ev.data); } catch { return; }
    if (!m || (m.t !== 'welcome' && m.t !== 'estado')) return;
    if (m.t === 'welcome' && Array.isArray(m.catalogoBolas)) h.bolas = m.catalogoBolas;
    if (!m.estado) return;
    // Mesma regra do jogo: "cheio" troca tudo; senão só os campos que vieram.
    const { cheio, pokemons, pkMud, pkFora, dexMud, dexFora, ...resto } = m.estado;
    if (cheio || !h.eu || m.t === 'welcome') h.eu = resto;
    else Object.assign(h.eu, resto);
    h.at = Date.now();
  }
  function Hooked(url, protocols) {
    const ws = protocols === undefined ? new Native(url) : new Native(url, protocols);
    try {
      if (new URL(String(url), location.href).host === location.host) {
        h.ws = ws;
        ws.addEventListener('message', feed);
      }
    } catch { /* endereço estranho: deixa como está */ }
    return ws;
  }
  Hooked.prototype = Native.prototype;
  Object.setPrototypeOf(Hooked, Native);
  window.WebSocket = Hooked;
}

try {
  contextBridge.executeInMainWorld({ func: pokeidleHook });
} catch { /* página sem acesso: ignora */ }
