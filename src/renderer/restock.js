'use strict';

/* global cfg, views, $, save, toast, log, gameKind */

// ---------------------------------------------------------------------------
// Compra automática (só PokeIdle)
//
// Igual ao PokeIdle Deck: quando a conta tem menos Pokébolas, Revives ou
// Potions do que o mínimo, compra na loja do jogo até chegar no alvo, sem
// deixar o ouro cair abaixo do piso. A compra é a mesma que o botão "Comprar"
// da loja manda ao servidor (shop.buy); a loja aceita até 9.999 por vez,
// então quantidades maiores vão em lotes, um por minuto.
// ---------------------------------------------------------------------------

const RESTOCK_EVERY = 60 * 1000;
const RESTOCK_MAX_LOTE = 9999;

// Potions e Revives da loja do NPC (preço em ouro, de /assets/items.json).
const RESTOCK_ITEMS = {
  revive: [{ id: 205, nome: 'Revive', preco: 600 }, { id: 206, nome: 'Max Revive', preco: 2500 }],
  potion: [
    { id: 200, nome: 'Small Potion', preco: 50 }, { id: 201, nome: 'Great Potion', preco: 150 },
    { id: 202, nome: 'Ultra Potion', preco: 400 }, { id: 203, nome: 'Hyper Potion', preco: 800 },
    { id: 204, nome: 'Ultimate Potion', preco: 1500 },
  ],
};

// Valores iniciais: os mesmos do PokeIdle Deck.
const RESTOCK_DEFAULT = {
  on: false,
  balls: { on: true, id: 4, below: 5000, keep: 30000 },
  revive: { on: true, id: 205, below: 100, keep: 500 },
  potion: { on: false, id: 204, below: 2000, keep: 5000 },
  potionFirst: false,
  goldFloor: 1000000,
};

function sanitizeRestock(r) {
  const d = RESTOCK_DEFAULT;
  const x = r && typeof r === 'object' ? r : {};
  const n = (v, def) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : def);
  const slot = (s, def) => {
    const o = s && typeof s === 'object' ? s : {};
    return { on: o.on === undefined ? def.on : !!o.on, id: n(o.id, def.id), below: n(o.below, def.below), keep: n(o.keep, def.keep) };
  };
  return {
    on: !!x.on,
    balls: slot(x.balls, d.balls),
    revive: slot(x.revive, d.revive),
    potion: slot(x.potion, d.potion),
    potionFirst: !!x.potionFirst,
    goldFloor: n(x.goldFloor, d.goldFloor),
  };
}

// Roda dentro da página do PokeIdle: confere o estoque e manda as compras.
const RESTOCK_RUN = (r, itemPrices) => `(() => {
  const h = window.__multiidlePoke;
  if (!h) return { ok: false, why: 'o jogo precisa recarregar uma vez' };
  if (!h.eu) return { ok: false, why: 'esperando o jogo entrar' };
  if (!h.ws || h.ws.readyState !== 1) return { ok: false, why: 'jogo sem conexão' };
  const r = ${JSON.stringify(r)};
  const prices = ${JSON.stringify(itemPrices)};
  const eu = h.eu;
  let gold = Number(eu.gold) || 0;
  const bought = [], skipped = [];
  const order = r.potionFirst ? ['potion', 'balls', 'revive'] : ['balls', 'revive', 'potion'];
  for (const k of order) {
    const s = r[k];
    if (!s || !s.on) continue;
    const isBall = k === 'balls';
    const have = Number((isBall ? eu.balls : eu.items) && (isBall ? eu.balls : eu.items)[s.id]) || 0;
    if (have >= s.below) continue;
    const ball = isBall ? (h.bolas || []).find((b) => b.id === s.id) : null;
    const price = isBall ? (ball && ball.compravel !== false ? Number(ball.priceGold) : 0) : Number(prices[s.id]) || 0;
    const name = isBall ? (ball && ball.nome) || ('bola ' + s.id) : ('item ' + s.id);
    if (!(price > 0)) { skipped.push(name + ': não está à venda'); continue; }
    const can = Math.floor((gold - r.goldFloor) / price);
    const qty = Math.min(${RESTOCK_MAX_LOTE}, Math.max(0, s.keep - have), can);
    if (qty <= 0) { skipped.push(name + ': ouro no piso'); continue; }
    h.ws.send(JSON.stringify({ t: 'shop.buy', kind: isBall ? 'ball' : 'item', id: s.id, qty }));
    gold -= qty * price;
    bought.push({ k, id: s.id, name, qty, price, have });
  }
  return { ok: true, gold: Number(eu.gold) || 0, bought, skipped,
    stock: { balls: r.balls.on ? Number(eu.balls && eu.balls[r.balls.id]) || 0 : null,
      revive: r.revive.on ? Number(eu.items && eu.items[r.revive.id]) || 0 : null,
      potion: r.potion.on ? Number(eu.items && eu.items[r.potion.id]) || 0 : null } };
})()`;

const restockPrices = () => Object.fromEntries([...RESTOCK_ITEMS.revive, ...RESTOCK_ITEMS.potion].map((i) => [i.id, i.preco]));
const itemName = (id) => ([...RESTOCK_ITEMS.revive, ...RESTOCK_ITEMS.potion].find((i) => i.id === id) || {}).nome || `item ${id}`;
const fmtN = (v) => Number(v || 0).toLocaleString('pt-BR');

async function restockTick() {
  if (typeof views === 'undefined') return;
  for (const v of views.values()) {
    const r = v.p.restock;
    if (!r || !r.on || !v.ready || v.p.cpu === 'frozen' || gameKind(v.p) !== 'pokeidle') continue;
    const res = await v.wv.executeJavaScript(RESTOCK_RUN(r, restockPrices())).catch(() => null);
    v.restockState = res;
    if (!res || !res.ok) continue;
    for (const b of res.bought) {
      const nome = b.k === 'balls' ? b.name : itemName(b.id);
      log(`${v.p.name} (PokeIdle): comprou ${fmtN(b.qty)} ${nome} por ${fmtN(b.qty * b.price)} de ouro (tinha ${fmtN(b.have)})`);
    }
  }
}

// ---------- Janela de configuração ----------

let restockPanel = null;

function fillSelect(sel, list, value) {
  sel.replaceChildren(...list.map((i) => { const o = document.createElement('option'); o.value = i.id; o.textContent = i.preco ? `${i.nome} (${fmtN(i.preco)} de ouro)` : i.nome; return o; }));
  if (![...sel.options].some((o) => Number(o.value) === value)) {
    const o = document.createElement('option'); o.value = value; o.textContent = `id ${value}`; sel.appendChild(o);
  }
  sel.value = String(value);
}

async function openRestock(v) {
  restockPanel = v;
  const r = sanitizeRestock(v.p.restock);
  const f = $('#form-restock');
  $('#restock-title').textContent = `Compra automática · ${v.p.name}`;
  f.on.checked = r.on;
  f.potionFirst.checked = r.potionFirst;
  f.goldFloor.value = r.goldFloor;
  // Bolas à venda: lidas do próprio jogo (nome e preço).
  const bolas = v.ready ? await v.wv.executeJavaScript('(window.__multiidlePoke && window.__multiidlePoke.bolas || []).filter((b) => b.compravel !== false).map((b) => ({ id: b.id, nome: b.nome, preco: b.priceGold }))').catch(() => []) : [];
  fillSelect(f.ballsId, (bolas || []).sort((a, b) => a.preco - b.preco), r.balls.id);
  fillSelect(f.reviveId, RESTOCK_ITEMS.revive, r.revive.id);
  fillSelect(f.potionId, RESTOCK_ITEMS.potion, r.potion.id);
  for (const k of ['balls', 'revive', 'potion']) {
    f[`${k}On`].checked = r[k].on;
    f[`${k}Below`].value = r[k].below;
    f[`${k}Keep`].value = r[k].keep;
  }
  const st = v.restockState;
  $('#restock-status').textContent = !r.on ? 'Desligada nesta conta.'
    : !st ? 'Confere a cada minuto.'
      : !st.ok ? `Agora: ${st.why}.`
        : `Agora: ${fmtN(st.gold)} de ouro${st.stock.balls != null ? ` · ${fmtN(st.stock.balls)} bolas` : ''}${st.stock.revive != null ? ` · ${fmtN(st.stock.revive)} revives` : ''}${st.stock.potion != null ? ` · ${fmtN(st.stock.potion)} potions` : ''}${st.skipped.length ? ` · ${st.skipped.join(', ')}` : ''}`;
  $('#dlg-restock').showModal();
}

function readRestockForm() {
  const f = $('#form-restock');
  const slot = (k) => ({ on: f[`${k}On`].checked, id: Number(f[`${k}Id`].value), below: Number(f[`${k}Below`].value), keep: Number(f[`${k}Keep`].value) });
  return sanitizeRestock({ on: f.on.checked, balls: slot('balls'), revive: slot('revive'), potion: slot('potion'), potionFirst: f.potionFirst.checked, goldFloor: Number(f.goldFloor.value) });
}

function initRestock() {
  const f = $('#form-restock');
  if (!f) return;
  f.addEventListener('submit', (e) => {
    const v = restockPanel;
    if (!v) return;
    const r = readRestockForm();
    for (const k of ['balls', 'revive', 'potion']) {
      if (r[k].on && r[k].keep <= r[k].below) {
        e.preventDefault();
        toast('O "até" precisa ser maior que o "menos de".');
        return;
      }
    }
    v.p.restock = r;
    save();
    toast(r.on ? `Compra automática ligada em ${v.p.name}.` : `Compra automática desligada em ${v.p.name}.`);
    setTimeout(restockTick, 1500);
  });
  $('#restock-all').addEventListener('click', () => {
    const r = readRestockForm();
    let n = 0;
    for (const p of cfg.panels) if (gameKind(p) === 'pokeidle') { p.restock = { ...r }; n += 1; }
    save();
    $('#dlg-restock').close();
    toast(`Mesma compra automática em ${n} conta(s) do PokeIdle.`);
    setTimeout(restockTick, 1500);
  });
  setInterval(restockTick, RESTOCK_EVERY);
}
