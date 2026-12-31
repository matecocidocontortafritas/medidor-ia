// Genera build/icono.png, .icns (en Mac) y .ico. Uso: npm run icono
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const build = path.join(__dirname, '..', 'build');
app.whenReady().then(async () => {
  const v = new BrowserWindow({ show: false });
  await v.loadURL('data:text/html,<canvas>');
  const url = await v.webContents.executeJavaScript(`(() => {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
    const r = (a, b, w, h, q, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(a, b, w, h, q); x.fill(); };
    r(100, 100, 824, 824, 185, '#232429');
    [['#e08a6b', .55], ['#2fbf98', .85], ['#6ea3ff', .35]].forEach(([col, f], i) => {
      const a = 262 + i * 180; r(a, 262, 140, 500, 40, 'rgba(255,255,255,.13)'); r(a, 262 + 500 * (1 - f), 140, 500 * f, 40, col);
    });
    return c.toDataURL('image/png'); })()`);
  const png = path.join(build, 'icono.png');
  fs.mkdirSync(build, { recursive: true });
  fs.writeFileSync(png, Buffer.from(url.split(',')[1], 'base64'));
  const { nativeImage } = require('electron');
  const p256 = nativeImage.createFromPath(png).resize({ width: 256, height: 256, quality: 'best' }).toPNG();
  const cab = Buffer.alloc(22);
  cab.writeUInt16LE(1, 2); cab.writeUInt16LE(1, 4); cab.writeUInt16LE(1, 10); cab.writeUInt16LE(32, 12);
  cab.writeUInt32LE(p256.length, 14); cab.writeUInt32LE(22, 18);
  fs.writeFileSync(path.join(build, 'icono.ico'), Buffer.concat([cab, p256]));
  if (process.platform === 'darwin') {
    const set = path.join(build, 'icono.iconset');
    fs.mkdirSync(set, { recursive: true });
    for (const n of [16, 32, 128, 256, 512]) for (const e of [1, 2])
      execFileSync('sips', ['-z', String(n * e), String(n * e), png, '--out', path.join(set, `icon_${n}x${n}${e === 2 ? '@2x' : ''}.png`)]);
    execFileSync('iconutil', ['-c', 'icns', set, '-o', path.join(build, 'icono.icns')]);
    fs.rmSync(set, { recursive: true });
  }
  app.quit();
});
