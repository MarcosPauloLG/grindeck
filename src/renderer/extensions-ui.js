'use strict';

/* global api, $, toast */

// Configurações > Extensões do Chrome
function renderExtList(list) {
  const ul = $('#ext-list');
  if (!ul) return;
  ul.replaceChildren();
  if (!list || !list.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'Nenhuma extensão instalada.';
    ul.appendChild(li);
    return;
  }
  for (const x of list) {
    const li = document.createElement('li');
    const on = document.createElement('input');
    on.type = 'checkbox';
    on.checked = x.on;
    on.title = 'Ligada nas contas';
    on.addEventListener('change', async () => {
      const r = await api.extToggle(x.key, on.checked);
      renderExtList(r.list);
      toast(on.checked ? `${x.name} ligada. Recarregue os jogos.` : `${x.name} desligada. Recarregue os jogos.`);
    });
    const name = document.createElement('span');
    name.className = 'ext-name';
    name.textContent = `${x.name}${x.version ? ` ${x.version}` : ''}`;
    const sub = document.createElement('small');
    sub.className = x.error ? 'ext-err' : 'muted';
    sub.textContent = x.error ? `não carregou: ${x.error}` : (x.from === 'loja' ? 'Chrome Web Store' : 'pasta');
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn';
    del.textContent = 'Remover';
    del.addEventListener('click', async () => {
      const r = await api.extRemove(x.key);
      renderExtList(r.list);
      toast(`${x.name} removida.`);
    });
    li.append(on, name, sub, del);
    ul.appendChild(li);
  }
}

async function refreshExtList() {
  renderExtList(await api.extList().catch(() => []));
}

function initExtensionsUi() {
  const store = $('#ext-add-store');
  if (!store) return;
  const busy = (b, on, label) => { b.disabled = on; b.textContent = label; };
  store.addEventListener('click', async () => {
    const link = $('#ext-link').value.trim();
    if (!link) { toast('Cole o link da extensão na Chrome Web Store.'); return; }
    busy(store, true, 'Baixando…');
    const r = await api.extAddStore(link);
    busy(store, false, 'Instalar');
    renderExtList(r.list);
    if (r.ok) { $('#ext-link').value = ''; toast(`${r.added.name} instalada em todas as contas. Recarregue os jogos.`); }
    else toast(`Não instalou: ${r.error}`);
  });
  $('#ext-add-folder').addEventListener('click', async () => {
    const r = await api.extAddFolder();
    renderExtList(r.list);
    if (r.ok && r.added) toast(`${r.added.name} instalada em todas as contas. Recarregue os jogos.`);
    else if (!r.ok) toast(`Não instalou: ${r.error}`);
  });
}
