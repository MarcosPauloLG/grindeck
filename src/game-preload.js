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

// PokeAFK: ao abrir/recarregar, o jogo mostra "Continuar como <conta>" com a conta já salva.
// Clica nesse botão uma vez por carregamento (só se houver exatamente um), para a conta
// voltar sozinha. Não digita nada nem mexe em senha; "Entrar com outra conta" segue no jogo.
function pokeafkContinuar() {
  if (location.hostname !== 'pokeafk.io' && !location.hostname.endsWith('.pokeafk.io')) return;
  let feito = false;
  const fim = Date.now() + 90 * 1000;
  const olhar = () => {
    if (feito || Date.now() > fim) return true;
    const bts = [...document.querySelectorAll('button, a, [role="button"]')].filter((b) => /^\W*continuar como\s+\S/i.test((b.textContent || '').trim()) && b.offsetParent !== null && !b.disabled);
    if (bts.length !== 1) return false;
    feito = true;
    setTimeout(() => { try { bts[0].click(); } catch { /* segue */ } }, 600);
    return true;
  };
  const comecar = () => {
    if (olhar()) return;
    const obs = new MutationObserver(() => { if (olhar()) obs.disconnect(); });
    obs.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => obs.disconnect(), 90 * 1000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', comecar, { once: true });
  else comecar();
}
try { pokeafkContinuar(); } catch { /* ignora */ }
