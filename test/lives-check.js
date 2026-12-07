'use strict';

const { session } = require('electron');

// Confere a checagem de "ao vivo" da Twitch e da Kick: pega canais que estão
// no ar agora e confirma que aparecem como ao vivo (e um inexistente, não).
module.exports = async function livesCheck({ win, quit }) {
  await new Promise((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', r) : r()));
  const ks = session.fromPartition('persist:lives-check');

  let kickLive = [];
  for (const url of ['https://kick.com/stream/livestreams/pt?page=1&limit=5&sort=desc',
    'https://kick.com/stream/livestreams/en?page=1&limit=5&sort=desc']) {
    try {
      const r = await ks.fetch(url, { headers: { Accept: 'application/json' } });
      const j = await r.json();
      const list = (j.data || j || []).map((s) => s.channel && s.channel.slug).filter(Boolean);
      console.log(`${url} -> ${r.status} ${list.join(', ')}`);
      kickLive = kickLive.concat(list);
    } catch (err) {
      console.log(`${url} -> erro ${err.message}`);
    }
  }
  kickLive = kickLive.slice(0, 3);

  const res = await win.webContents.executeJavaScript(`api.livesStatus({
    twitch: ['gaules', 'canal_que_nao_existe_123xyz'],
    kick: ${JSON.stringify([...kickLive, 'canal-que-nao-existe-123xyz'])}
  })`);
  console.log(JSON.stringify(res, null, 2));
  quit();
};
