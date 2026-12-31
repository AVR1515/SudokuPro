const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const root = path.join(__dirname, '..', 'icons'); const svg = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8');
  const b = await chromium.launch(); const p = await b.newPage();
  const shot = async (name, size, html) => {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<body style="margin:0;background:transparent">${html}</body>`);
    await p.screenshot({ path: path.join(root, name), omitBackground: true });
  };
  const img = (s, extra = '') => `<div style="width:${s}px;height:${s}px;${extra}">${svg.replace('<svg ', `<svg width="${s}" height="${s}" `)}</div>`;
  await shot('icon-192.png', 192, img(192));
  await shot('icon-512.png', 512, img(512));
  await shot('apple-touch-icon.png', 180, img(180));
  // maskable: fondo completo y contenido en la zona segura (80%)
  const inner = svg.replace('<svg ', '<svg width="410" height="410" ');
  await shot('maskable-512.png', 512, `<div style="width:512px;height:512px;background:linear-gradient(#4aa3ff,#1f62c9);display:grid;place-items:center">${inner}</div>`);
  await b.close();
})();
