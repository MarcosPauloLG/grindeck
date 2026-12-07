'use strict';

// Ensaio do resgate da Twitch com o login de uma conta (não confirma o resgate).
// PART = partição da conta, CH = canal ao vivo, TITLE = nome do prêmio.
const { BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function redeemDry({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const file = path.join(out, 'redeem-dry.txt');
  try {
    await sleep(3000);
    const code = await win.webContents.executeJavaScript(`TWITCH_REDEEM(${JSON.stringify([process.env.TITLE || 'Bônus +15% XP PokeIdle'])}, true)`);
    const w = new BrowserWindow({ show: false, width: 420, height: 800, webPreferences: { partition: process.env.PART, offscreen: true } });
    w.webContents.setAudioMuted(true);
    await w.loadURL(`https://www.twitch.tv/popout/${process.env.CH}/chat?popout=`);
    await sleep(15000);
    const r = await w.webContents.executeJavaScript(code, true);
    fs.writeFileSync(file, JSON.stringify(r));
    w.destroy();
  } catch (e) {
    fs.writeFileSync(file, 'erro: ' + e.stack);
  } finally {
    quit();
  }
};
