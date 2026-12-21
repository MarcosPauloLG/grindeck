// Contador anônimo de uso do Grindeck.
// O app manda, no máximo 1 vez por dia, um código aleatório e a versão. Não guardamos IP,
// nome, conta nem jogo. Só o dono vê os números, em /uso, com a senha do segredo USO_CHAVE.
export const ID_RE = /^[0-9a-f]{32}$/;
export const VERSAO_RE = /^[0-9A-Za-z.\-]{1,30}$/;
export const DIAS_GUARDADOS = 31;
export const MAX_POR_DIA = 20000; // teto contra abuso (a conta grátis não estoura)

const diaMenos = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);

export function usoTabela(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS uso (dia TEXT NOT NULL, id TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (dia, id)) WITHOUT ROWID');
}
export function usoMarcar(sql, id, v) {
  usoTabela(sql);
  const hoje = diaMenos(0);
  if (sql.exec('SELECT COUNT(*) AS n FROM uso WHERE dia = ?', hoje).one().n >= MAX_POR_DIA) return false;
  sql.exec('INSERT INTO uso (dia, id, v) VALUES (?, ?, ?) ON CONFLICT (dia, id) DO UPDATE SET v = excluded.v', hoje, id, v);
  sql.exec('DELETE FROM uso WHERE dia < ?', diaMenos(DIAS_GUARDADOS));
  return true;
}
export function usoResumo(sql) {
  usoTabela(sql);
  const pessoas = (dias) => sql.exec('SELECT COUNT(DISTINCT id) AS n FROM uso WHERE dia > ?', diaMenos(dias)).one().n;
  return {
    hoje: pessoas(1), semana: pessoas(7), mes: pessoas(30),
    dias: sql.exec('SELECT dia, COUNT(*) AS n FROM uso WHERE dia > ? GROUP BY dia ORDER BY dia DESC', diaMenos(30)).toArray(),
    // versão mais recente de cada pessoa nos últimos 7 dias
    versoes: sql.exec('SELECT v, COUNT(*) AS n FROM (SELECT id, v, MAX(dia) FROM uso WHERE dia > ? GROUP BY id) GROUP BY v ORDER BY n DESC', diaMenos(7)).toArray(),
  };
}

export const PAGINA = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Uso do Grindeck</title>
<style>body{margin:0;background:#15111f;color:#eee;font:16px system-ui,sans-serif}main{max-width:560px;margin:auto;padding:24px 16px}h1{font-size:22px}h2{font-size:15px;color:#b9a9e8;margin:24px 0 8px}
form{display:flex;gap:8px}input{flex:1;min-width:0}input,button{font:inherit;padding:10px;border-radius:9px;border:1px solid #4a3d70;background:#211a33;color:#fff}button{background:#7c5bf2;cursor:pointer}
.n{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:18px}.n div{background:#211a33;border-radius:12px;padding:14px;text-align:center}.n b{display:block;font-size:30px}.n span{color:#a9a1c0;font-size:13px}
.l{display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #2b2340}#erro{color:#ff9a9a}small{color:#a9a1c0}</style></head><body><main>
<h1>Uso do Grindeck</h1><form id="f"><input id="s" type="password" autocomplete="current-password" placeholder="Senha" aria-label="Senha" required><button>Ver</button></form><p id="erro" role="alert"></p>
<section id="r" hidden><div class="n"><div><b id="h"></b><span>hoje</span></div><div><b id="w"></b><span>7 dias</span></div><div><b id="m"></b><span>30 dias</span></div></div>
<h2>Versões (7 dias)</h2><div id="v"></div><h2>Por dia</h2><div id="d"></div><p><small>Só conta quem tem uma versão com o contador e aceitou participar. O dia vira às 21h de Brasília.</small></p></section>
</main><script>
const $=(i)=>document.getElementById(i);
function lista(el,l,k){el.textContent='';for(const x of l){const d=document.createElement('div');d.className='l';const a=document.createElement('span');a.textContent=x[k];const b=document.createElement('b');b.textContent=x.n;d.append(a,b);el.append(d)}}
$('f').onsubmit=async(e)=>{e.preventDefault();$('erro').textContent='';try{const r=await fetch('/v1/uso/resumo',{method:'POST',headers:{Authorization:'Bearer '+encodeURIComponent($('s').value)}});
if(!r.ok){$('r').hidden=true;$('erro').textContent=r.status===503?'A senha ainda não foi criada na ponte.':'Senha errada.';return}
const u=await r.json();$('h').textContent=u.hoje;$('w').textContent=u.semana;$('m').textContent=u.mes;lista($('v'),u.versoes,'v');lista($('d'),u.dias,'dia');$('r').hidden=false}catch{$('erro').textContent='Sem conexão.'}};
</script></body></html>`;
