'use strict';

/* global cfg, $, gameById, livesPartition, loginSource, accountLabel, prioOfPanel, poolStatus, shortBonus, chooseBonus,
   fmtHoras, isPokeIdle, boostsDe, livesKind, livesOpc, HORA, BANK_LOW */

// ---------------------------------------------------------------------------
// As 2 vagas da Twitch e as 2 da Kick
//
// A Twitch só dá pontos e baú em 2 lives por vez em cada login. Quem usa o mesmo login em
// vários jogos abria 4 ou 6 lives e só 2 valiam, sem escolher quais. A Kick é igual: no registro,
// com 4 ou com 10 lives abertas, só 2 canais juntavam pontos. Aqui o Grindeck escolhe.
// Twitch:
//   - Vaga 1: sempre do PokeIdle, para o XP nunca desligar.
//   - Vaga 2: do outro jogo do login (ex.: Naruto) até todos os bônus dele terem 12h; aí vai
//     para o PokeIdle (Shiny e Captura) e volta quando algum bônus do outro cair abaixo de 6h.
//   - Proteção: XP do PokeIdle abaixo de 3h fica com as 2 vagas até ter 6h.
// Sem PokeIdle no login, cada jogo pega uma vaga; quem tem menos horas vai primeiro.
// Kick: as 2 vagas são do PokeIdle, porque o XP de lá (200 por hora) gasta tudo o que as duas
// rendem. Os outros jogos só entram quando falta canal do PokeIdle ao vivo.
// Os números das colunas Twitch e Kick são o máximo da conta (0 = fora).
// ---------------------------------------------------------------------------

const VAGAS_POR_LOGIN = 2; // igual nos dois sites
const VAGA_XP_BAIXO = 3 * HORA;
const VAGA_XP_OK = 6 * HORA;
const VAGA_OUTRO_BAIXO = 6 * HORA;
const VAGA_OUTRO_CHEIO = BANK_LOW - 60000; // 12h, com 1 min de folga (o relógio já andou)
const VAGA_FOLGA = 2 * HORA; // quem está com a vaga só perde para outro com 2h a menos

const vagasMem = { xp: new Set(), cheio: new Set(), dono: new Map() };
let vagasAgora = []; // um item por site e login dividido: { site, login, contas: [id], vagas: [{ p, canal, why }], fora: [{ p, why }] }

// O que a conta precisa deste site agora.
function pedidoDeVaga(p, site) {
  const g = gameById(p.gameId);
  const prio = boostsDe(g) ? null : prioOfPanel(p);
  if (!prio || !prio.on || !prio[site].length) return { tipo: isPokeIdle(g) ? 'idle' : 'livre', nome: '', rem: 0 };
  if (livesKind(g) && !(p.vinculoLive && p.vinculoLive[site])) return { tipo: 'vinculo', nome: '', rem: 0 };
  const { list, rem } = poolStatus(p, prio, site);
  if (isPokeIdle(g) && site === 'kick') return { tipo: 'idle', urgente: true, nome: shortBonus(list[0]), rem: rem[0] };
  if (isPokeIdle(g)) {
    if (rem[0] < VAGA_XP_BAIXO) vagasMem.xp.add(p.id);
    else if (rem[0] >= VAGA_XP_OK) vagasMem.xp.delete(p.id);
    return { tipo: 'idle', urgente: vagasMem.xp.has(p.id), nome: shortBonus(list[0]), rem: rem[0] };
  }
  if (rem.every((r) => r >= VAGA_OUTRO_CHEIO)) vagasMem.cheio.add(`${site}|${p.id}`);
  else if (rem.some((r) => r < VAGA_OUTRO_BAIXO)) vagasMem.cheio.delete(`${site}|${p.id}`);
  const i = rem.indexOf(Math.min(...rem));
  return { tipo: vagasMem.cheio.has(`${site}|${p.id}`) ? 'cheio' : 'precisa', nome: shortBonus(list[i]), rem: rem[i] };
}

function dividirLogin(login, grupo, site) {
  const kick = site === 'kick';
  const mem = `${site}|${login}`;
  const contas = grupo.map((c) => ({ ...c, ...pedidoDeVaga(c.p, site), meus: [] }));
  const usados = new Set();
  const vagas = [];
  const dar = (c, why) => {
    if (vagas.length >= VAGAS_POR_LOGIN || c.meus.length >= c.max) return;
    // Dois jogos no mesmo canal gastariam os mesmos pontos: cada um fica com o seu canal.
    const canal = c.canais.find((x) => !usados.has(x));
    if (!canal) return;
    usados.add(canal);
    c.meus.push(canal);
    vagas.push({ p: c.p, canal, why });
  };
  const de = (tipo) => contas.filter((c) => c.tipo === tipo);
  const peso = (c) => c.rem - (vagasMem.dono.get(mem) === c.p.id ? VAGA_FOLGA : 0);
  const idle = de('idle');
  const precisa = de('precisa').sort((a, b) => peso(a) - peso(b));
  const falta = (c) => `${c.nome} com ${fmtHoras(c.rem)}`;
  const junta = (c) => { const b = chooseBonus(c.p, site); return b && b.titles.length ? `juntando para ${shortBonus(b.titles[0])}` : 'juntando pontos'; };
  idle.forEach((c) => dar(c, !c.nome ? 'juntando pontos' : kick ? `${c.nome} na frente` : `${c.nome} sempre ligado`));
  idle.filter((c) => c.urgente).forEach((c) => dar(c, kick ? (c.nome ? `${c.nome}, e Captura a cada 8h de ${c.nome}` : 'juntando pontos') : `${falta(c)}: as 2 vagas até ter 6h`));
  precisa.forEach((c) => dar(c, falta(c)));
  idle.forEach((c) => dar(c, junta(c)));
  const resto = [...de('livre'), ...de('cheio'), ...de('vinculo')];
  resto.forEach((c) => dar(c, 'sobrou vaga'));
  [...precisa, ...resto].forEach((c) => dar(c, 'sobrou vaga'));

  const outro = vagas.find((v) => precisa.some((c) => c.p === v.p));
  if (outro) vagasMem.dono.set(mem, outro.p.id); else vagasMem.dono.delete(mem);
  const xpBaixo = idle.some((c) => c.urgente);
  const porque = (c) => {
    if (!c.canais.length) return 'nenhum canal ao vivo';
    if (kick && idle.length) return 'as 2 vagas estão com o PokeIdle';
    if (c.tipo === 'cheio') return 'bônus cheios: volta com menos de 6h';
    if (c.tipo === 'vinculo') return kick ? 'falta vincular a Kick no jogo' : 'falta vincular a Twitch no jogo';
    if (c.tipo === 'precisa') return xpBaixo ? 'espera o XP do PokeIdle ter 6h' : 'espera a vez';
    return 'só entra quando sobra vaga';
  };
  vagasAgora.push({
    site,
    login,
    contas: contas.map((c) => c.p.id),
    vagas,
    fora: contas.filter((c) => !c.meus.length).map((c) => ({ p: c.p, why: porque(c) })),
  });
  return contas.map((c) => [c.p.id, c.meus]);
}

// contas = [{ p, canais: [ao vivo, na ordem], max }]. Devolve [[id da conta, canais a assistir]].
function dividirVagas(contas, ligado, site = 'twitch') {
  vagasAgora = vagasAgora.filter((l) => l.site !== site);
  const logins = new Map();
  for (const c of contas) {
    if (!(c.max > 0)) continue;
    const k = livesPartition(c.p);
    if (!logins.has(k)) logins.set(k, []);
    logins.get(k).push(c);
  }
  const out = [];
  for (const [login, grupo] of logins) {
    const normal = grupo.map((c) => [c.p.id, c.canais.slice(0, c.max)]);
    const canais = new Set(normal.flatMap(([, l]) => l));
    // Uma conta só, ou tudo cabe em 2: nada a dividir.
    if (!ligado || grupo.length < 2 || canais.size <= VAGAS_POR_LOGIN) out.push(...normal);
    else out.push(...dividirLogin(login, grupo, site));
  }
  return out;
}

// Por que esta conta está sem live neste site ('' = não foi a divisão).
function vagaFora(p, site = 'twitch') {
  const x = vagasAgora.filter((l) => l.site === site).flatMap((l) => l.fora).find((f) => f.p === p);
  return x ? x.why : '';
}
const vagaDividida = (p, site = 'twitch') => vagasAgora.some((l) => l.site === site && l.contas.includes(p.id));

// ---------- Janela "Lives": a explicação e quem está com cada vaga agora ----------

function pintarVagas(g) {
  const box = $('#lives-vagas-agora');
  const nomeJogo = (p) => { const j = gameById(p.gameId); return j ? j.name : p.name; };
  const meus = vagasAgora.filter((l) => l.contas.some((id) => { const p = cfg.panels.find((x) => x.id === id); return p && p.gameId === g.id; }));
  const logins = [...new Set(meus.map((l) => l.login))];
  meus.sort((a, b) => logins.indexOf(a.login) - logins.indexOf(b.login) || (a.site < b.site ? 1 : -1)); // cada login: Twitch e Kick
  $('#lives-vagas-tit').hidden = !meus.length;
  box.replaceChildren(...meus.map((l) => {
    const dono = cfg.panels.find((x) => x.id === l.contas[0]);
    const row = document.createElement('div');
    row.className = `vg-login ${l.site}`;
    const nome = document.createElement('b');
    nome.textContent = dono ? loginSource(dono).name : '';
    nome.title = dono ? `Login de ${accountLabel(loginSource(dono))}` : '';
    const site = document.createElement('small');
    site.textContent = l.site === 'kick' ? 'Kick' : 'Twitch';
    nome.appendChild(site);
    row.appendChild(nome);
    const item = (cls, n, jogo, canal, why) => {
      const el = document.createElement('div');
      el.className = `vg-item ${cls}`;
      el.innerHTML = '<i></i><div><span class="vg-jogo"></span> <span class="vg-canal"></span><small></small></div>';
      $('i', el).textContent = n;
      $('.vg-jogo', el).textContent = jogo;
      $('.vg-canal', el).textContent = canal;
      $('small', el).textContent = why;
      return el;
    };
    l.vagas.forEach((v, i) => row.appendChild(item('on', String(i + 1), nomeJogo(v.p), v.canal, v.why)));
    // Quem ficou de fora pelo mesmo motivo vai num quadro só.
    for (const why of new Set(l.fora.map((f) => f.why))) row.appendChild(item('off', '–', l.fora.filter((f) => f.why === why).map((f) => nomeJogo(f.p)).join(', '), '', why));
    return row;
  }));
}

function abrirVagas(g) {
  const form = $('#form-lives');
  form.vagasAuto.checked = livesOpc().vagas;
  const sync = () => $('#lives-vagas').classList.toggle('off', !form.vagasAuto.checked);
  form.vagasAuto.onchange = sync;
  sync();
  pintarVagas(g);
}

function salvarVagas() {
  cfg.settings.livesOpc = { ...livesOpc(), vagas: $('#form-lives').vagasAuto.checked };
}
