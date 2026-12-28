// electron scripts/gerar-icones.js — desenha o ícone do Grindeck (o mesmo do PC) em todos os tamanhos do Android
const { app, BrowserWindow } = require('electron'); const fs = require('fs'); const path = require('path');
const R = path.join(__dirname, '../android/app/src/main/res'), DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const desenhar = `(w,h,tipo)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),m=Math.min(w,h);
 x.translate(w/2,h/2);x.fillStyle='#1f1b2e';
 if(tipo==='splash')x.fillRect(-w/2,-h/2,w,h);if(tipo==='quadrado'){x.beginPath();x.roundRect(-m/2,-m/2,m,m,m*.2);x.fill()}if(tipo==='redondo'){x.beginPath();x.arc(0,0,m/2,0,7);x.fill()}
 const e=m*{splash:.16,quadrado:.39,redondo:.37,frente:.285}[tipo]/100;x.scale(e,e);x.fillStyle='#ffb020';
 for(let i=0;i<8;i++){x.save();x.rotate(i*Math.PI/4);x.fillRect(-15,-100,30,40);x.restore()}
 x.beginPath();x.arc(0,0,74,0,7);x.fill();x.fillStyle='#1f1b2e';x.beginPath();x.arc(0,0,56,0,7);x.fill();
 [[-36,-36],[4,-36],[-36,4],[4,4]].forEach(([a,b],i)=>{x.fillStyle=i===3?'#ffb020':'#fff';x.beginPath();x.roundRect(a,b,32,32,5);x.fill()});return c.toDataURL('image/png').split(',')[1]}`;
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false }); await w.loadURL('about:blank');
  const png = async (f, a, b, t) => fs.writeFileSync(path.join(R, f), Buffer.from(await w.webContents.executeJavaScript(`(${desenhar})(${a},${b},'${t}')`), 'base64'));
  for (const [d, k] of Object.entries(DENS)) {
    await png(`mipmap-${d}/ic_launcher.png`, 48 * k, 48 * k, 'quadrado'); await png(`mipmap-${d}/ic_launcher_round.png`, 48 * k, 48 * k, 'redondo'); await png(`mipmap-${d}/ic_launcher_foreground.png`, 108 * k, 108 * k, 'frente');
  }
  for (const d of fs.readdirSync(R)) { const f = path.join(R, d, 'splash.png'); if (fs.existsSync(f)) { const b = fs.readFileSync(f); await png(`${d}/splash.png`, b.readUInt32BE(16), b.readUInt32BE(20), 'splash'); } }
  app.quit();
}).catch((e) => { console.error(e); app.exit(1); });
