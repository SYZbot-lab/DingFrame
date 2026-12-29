import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
import { portraits } from './avatars.mjs';
const avatars = JSON.stringify(portraits);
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
