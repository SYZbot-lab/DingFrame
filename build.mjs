import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const colors = ['#ffc85d','#a8dfce','#ffafa1','#b5c7ff','#f5bce7','#bbdc83'];
const avatars = JSON.stringify(Array.from({length:18}, (_, i) => {
  const head = ['<circle cx="48" cy="48" r="47"/>','<rect x="4" y="4" width="88" height="88" rx="27"/>','<path d="M5 44L16 4L38 19H58L80 4L91 44Q96 92 48 92T5 44Z"/>'][i%3];
  const mouth = ['M35 61Q48 77 61 61','M41 63H55','M42 66Q48 54 54 66'][Math.floor(i/6)];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><g fill="${colors[i%6]}">${head}</g><g stroke="#181818" stroke-width="5" stroke-linecap="round" fill="none"><path d="M32 41v5M64 41v5 ${mouth}"/></g></svg>`;
  return ['头像 '+(i+1),'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')];
}));
const app = read('app.js')
  .replace('/* online */', () => read('online.js'))
  .replace('/* recovery */', () => read('recovery.js'))
  .replace('/* AVATARS */ []', () => avatars)
  .replace('/* markup */', () => JSON.stringify(read('main.html')));
const page = read('shell.html')
  .replace('/* style */', () => read('style.css')+'\n'+read('brand.css'))
  .replace('/* code */', () => app)
  .replace('@@SEED@@','{}').replace('@@MOVIE@@','');
const source = read('worker.js')
  .replace('/* BRAND_STYLE */ ""', () => JSON.stringify(read('brand.css')))
  .replace('/* AVATARS */ []', () => avatars)
  .replace('/* STUDIO_HTML */ ""', () => JSON.stringify(page));
mkdirSync('dist',{recursive:true});
writeFileSync('dist/worker.js', source);
writeFileSync('dist/index.html', page);
