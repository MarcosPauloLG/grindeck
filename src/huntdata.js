'use strict';

// Dados das caçadas, tirados dos arquivos públicos dos próprios jogos:
// - Idle Pokemoon: /api/meta (zonas, Pokémon, drops, tabela de tipos, TMs).
// - PokeAFK: a lista de caçadas que vem no pacote do site (lida como TEXTO e
//   convertida de JSON; nada do site é executado aqui).
// Guardado em memória por 1 hora.

const { net } = require('electron');

const TTL = 60 * 60 * 1000;
const cache = new Map();

async function get(url, type, ses) {
  const t0 = Date.now();
  const r = await (ses ? ses.fetch.bind(ses) : net.fetch)(url, { headers: { Accept: type === 'json' ? 'application/json' : '*/*' }, cache: 'no-store', signal: AbortSignal.timeout(25000) });
  if (process.env.MULTIIDLE_DEBUG) console.log('[caçadas]', r.status, url.slice(0, 80), Date.now() - t0, 'ms');
  if (!r.ok) throw new Error(`${new URL(url).hostname} respondeu ${r.status}`);
  return type === 'json' ? r.json() : r.text();
}

const str = (v, n = 80) => (typeof v === 'string' ? v.slice(0, n) : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

// O Pokemoon só manda as zonas para quem está logado: usa a sessão da conta.
async function moon(ses) {
  const j = await get('https://idlepokemoon.com.br/api/meta', 'json', ses);
  if (!j || !Array.isArray(j.zones)) throw new Error(ses ? 'o Pokemoon não mandou a lista de zonas (entre no jogo com esta conta)' : 'escolha uma conta do Pokemoon logada');
  const zones = [];
  for (const z of j.zones) {
    if (!z || z.city || !Array.isArray(z.pokemon) || !z.pokemon.length) continue;
    zones.push({
      name: str(z.name), region: str(z.region, 40), ilha: str(z.ilha, 40), lv: num(z.reqLevel) || 0,
      mons: z.pokemon.slice(0, 12).map((p) => ({
        name: str(p.name), arte: str(p.arte || p.baseName, 60), tier: str(p.tier, 4), t1: str(p.type1, 12), t2: p.type2 && p.type2 !== 'none' ? str(p.type2, 12) : '',
        loot: Array.isArray(p.loot) ? p.loot.slice(0, 40).map((x) => str(x, 60)) : [],
      })),
    });
  }
  const chart = {};
  for (const [k, v] of Object.entries(j.typeChart || {})) if (Array.isArray(v)) chart[str(k, 12)] = v.map((x) => str(x, 12));
  const tms = (Array.isArray(j.tms) ? j.tms : []).map((t) => ({
    move: str(t.move), type: str(t.type, 12), kind: str(t.kind, 12), tier: str(t.tier, 4),
  }));
  // Imagens: índice da Pokepédia do próprio jogo ([chave, nome, nº, imagem]).
  const sprites = {};
  try {
    const b = await get('https://idlepokemoon.com.br/pokepedia/busca.json', 'json');
    for (const p of (b && Array.isArray(b.p) ? b.p : [])) {
      if (Array.isArray(p) && typeof p[3] === 'string' && /^\/sprites\/[\w/.-]+(\?[\w=.-]*)?$/.test(p[3])) sprites[String(p[0]).toLowerCase()] = 'https://idlepokemoon.com.br' + p[3];
    }
  } catch { /* sem imagens */ }
  return { game: 'pokemoon', zones, chart, tms, sprites, at: Date.now() };
}

// Pega o primeiro array JSON '[{"id":"' do texto, respeitando strings.
function extractHunts(text) {
  const i = text.indexOf('[{"id":"');
  if (i < 0) return null;
  let d = 0; let j = i; let inStr = false;
  for (; j < text.length; j++) {
    const c = text[j];
    if (inStr) { if (c === '\\') { j++; continue; } if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '[') d++; else if (c === ']') { d--; if (d === 0) break; }
  }
  try { return JSON.parse(text.slice(i, j + 1)); } catch { return null; }
}

async function afk() {
  const base = 'https://pokeafk.io';
  const html = await get(`${base}/`, 'text');
  const mains = [...html.matchAll(/\/assets\/(main-[\w-]+\.js)/g)].map((m) => m[1]);
  let file = null;
  for (const m of [...new Set(mains)]) {
    const js = await get(`${base}/assets/${m}`, 'text');
    const f = /socialLinks-[\w-]+\.js/.exec(js);
    if (f) { file = f[0]; break; }
  }
  if (!file) throw new Error('não achei a lista de caçadas do PokeAFK');
  const hunts = extractHunts(await get(`${base}/assets/${file}`, 'text'));
  if (!Array.isArray(hunts) || !hunts.length) throw new Error('a lista de caçadas do PokeAFK mudou de formato');
  return {
    game: 'pokeafk',
    hunts: hunts.filter((h) => h && h.id).map((h) => ({
      name: str(h.name), region: str(h.region, 20), lv: num(h.recLv) || 0,
      lvs: Array.isArray(h.levels) ? h.levels.slice(0, 2).map(Number) : [],
      types: Array.isArray(h.types) ? h.types.slice(0, 2).map((t) => str(t, 12)) : [],
      main: num(h.main), badge: num(h.badge), mode: str(h.mode, 12),
      mons: Array.isArray(h.slots) ? h.slots.slice(0, 10).map((s) => ({ dex: num(s.dex), w: num(s.w) })) : [],
    })),
    at: Date.now(),
  };
}

async function load(game, force, ses) {
  const c = cache.get(game);
  if (!force && c && Date.now() - c.at < TTL) return c;
  const d = game === 'pokemoon' ? await moon(ses) : game === 'pokeafk' ? await afk() : null;
  if (!d) throw new Error('jogo sem ferramenta de caçada');
  cache.set(game, d);
  return d;
}

module.exports = { load, extractHunts };
