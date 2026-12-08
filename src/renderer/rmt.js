'use strict';

// RMT do Pokemoon: quanto de dinheiro real cada conta faz por hora.
// Conta: saldo por hora (ouro/h da caçada) × taxa (padrão R$ 0,05 por 1 de ouro).

const RMT_POR = { 1: '1 de ouro', 1000: '1 mil de ouro', 1000000: '1 milhão de ouro' };

function rmtConf() {
  const s = (cfg && cfg.settings) || {};
  const rate = Number(s.rmtRate);
  const per = Number(s.rmtPer);
  return { rate: Number.isFinite(rate) && rate >= 0 ? rate : 0.05, per: RMT_POR[per] ? per : 1 };
}

// R$ por hora a partir do ouro por hora (null se não tiver leitura).
function rmtHora(goldHour) {
  if (goldHour == null || !Number.isFinite(goldHour)) return null;
  const { rate, per } = rmtConf();
  return (goldHour / per) * rate;
}

const brl = (v) => (v == null ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 2 }));

// Lê só o saldo da caçada (não mexe na tela do jogo).
const RMT_READ = `(() => {
  const s = typeof window.IPM_ESTADO === 'function' ? window.IPM_ESTADO() : null;
  if (!s || !s.player) return { ok: false };
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const h = s.hunt && typeof s.hunt === 'object' ? s.hunt : null;
  const secs = h ? (n(h.secs) != null ? h.secs : (n(h.t0) != null ? (Date.now() - h.t0) / 1000 : null)) : null;
  const loot = h && Array.isArray(h.loot) ? h.loot.reduce((t, i) => t + (n(i.gold) || 0), 0) : 0;
  const zone = (s.inst && (s.inst.nome || s.inst.name)) || (s.zone && (s.zone.name || s.zone.nome)) || '';
  return {
    ok: true, trainer: String(s.player.name || ''), hunt: String(zone || ''), secs,
    goldHour: h && secs > 0 ? ((n(h.gold) || 0) + loot + (n(h.catchGold) || 0) - (n(h.supplyGold) || 0)) * 3600 / secs : null,
  };
})()`;

let rmtTimer = null;

async function rmtLer(v) {
  if (!v || !v.ready || v.p.cpu === 'frozen') return { ok: false, why: v && v.p.cpu === 'frozen' ? 'conta pausada' : 'carregando' };
  const d = await Promise.race([
    v.wv.executeJavaScript(RMT_READ).catch(() => null),
    new Promise((r) => setTimeout(() => r(null), 4000)),
  ]);
  return d && d.ok ? d : { ok: false, why: 'entre no jogo (Jogar)' };
}

async function rmtPintar() {
  const dlg = $('#dlg-rmt');
  if (!dlg.open) return;
  const contas = [...views.values()].filter((v) => gameKind(v.p) === 'pokemoon');
  const linhas = await Promise.all(contas.map(async (v) => ({ v, d: await rmtLer(v) })));
  let total = 0; let algum = false;
  const corpo = linhas.map(({ v, d }) => {
    const rh = d.ok ? rmtHora(d.goldHour) : null;
    if (rh != null) { total += rh; algum = true; }
    return `<tr>
      <td><i class="rmt-dot" style="background:${esc(v.p.color || '#8b5cf6')}"></i><b>${esc(v.p.name)}</b>${d.ok && d.trainer ? `<small>${esc(d.trainer)}${d.hunt ? ` · ${esc(d.hunt)}` : ''}</small>` : `<small>${esc(d.why || '')}</small>`}</td>
      <td>${d.ok && d.goldHour != null ? `${short(d.goldHour)}/h` : '—'}</td>
      <td class="rmt-money">${brl(rh)}</td>
      <td>${brl(rh == null ? null : rh * 24)}</td>
      <td>${brl(rh == null ? null : rh * 24 * 30)}</td>
    </tr>`;
  }).join('');
  $('#rmt-body').innerHTML = contas.length
    ? `<table class="htable rmt-table"><thead><tr><th>Conta</th><th>Saldo por hora</th><th>R$/hora</th><th>R$/dia</th><th>R$/mês</th></tr></thead><tbody>${corpo}</tbody>
       <tfoot><tr><td><b>Total</b></td><td></td><td class="rmt-money">${algum ? brl(total) : '—'}</td><td>${algum ? brl(total * 24) : '—'}</td><td>${algum ? brl(total * 24 * 30) : '—'}</td></tr></tfoot></table>`
    : '<p class="muted">Nenhuma conta do Pokemoon aberta.</p>';
}

function openRmt() {
  const dlg = $('#dlg-rmt');
  const c = rmtConf();
  $('#rmt-rate').value = String(c.rate).replace('.', ',');
  $('#rmt-per').value = String(c.per);
  $('#rmt-body').innerHTML = '<p class="muted">Lendo as contas…</p>';
  if (!dlg.open) dlg.showModal();
  rmtPintar();
  clearInterval(rmtTimer);
  rmtTimer = setInterval(() => { if (dlg.open) rmtPintar(); else clearInterval(rmtTimer); }, typeof liteMode === 'function' && liteMode() ? 15000 : 5000);
}

function initRmt() {
  const salvar = () => {
    const txt = String($('#rmt-rate').value).trim();
    const rate = Number(txt.includes(',') ? txt.replace(/\./g, '').replace(',', '.') : txt);
    if (!Number.isFinite(rate) || rate < 0) return;
    cfg.settings = { ...(cfg.settings || {}), rmtRate: rate, rmtPer: Number($('#rmt-per').value) || 1 };
    save();
    rmtPintar();
    for (const v of views.values()) if (gameKind(v.p) === 'pokemoon' && typeof renderMoon === 'function' && v.ready && v.p.cpu !== 'frozen') renderMoon(v);
  };
  $('#rmt-rate').addEventListener('change', salvar);
  $('#rmt-per').addEventListener('change', salvar);
  $('#dlg-rmt').addEventListener('close', () => clearInterval(rmtTimer));
}
