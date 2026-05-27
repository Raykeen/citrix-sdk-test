/**
 * build.js — инлайнит SDK-скрипты в index.html → dist/index.html
 * Запуск: node build.js
 */

const fs   = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

// Читаем исходники
const html      = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const bootstrap = fs.readFileSync(path.join(ROOT, 'node_modules/@citrix/ucsdk/CitrixBootstrap.js'), 'utf8');
const webrtc    = fs.readFileSync(path.join(ROOT, 'node_modules/@citrix/ucsdk/CitrixWebRTC.js'), 'utf8');

// Заменяем <script src="..."> → <script>...код...</script>
let result = html
  .replace(
    '<script src="/node_modules/@citrix/ucsdk/CitrixBootstrap.js"></script>',
    `<script>${bootstrap}</script>`
  )
  .replace(
    '<script src="/node_modules/@citrix/ucsdk/CitrixWebRTC.js"></script>',
    `<script>${webrtc}</script>`
  );

// Пишем в dist/
fs.mkdirSync(DIST, { recursive: true });
fs.writeFileSync(path.join(DIST, 'index.html'), result, 'utf8');

const size = (fs.statSync(path.join(DIST, 'index.html')).size / 1024).toFixed(1);
console.log(`dist/index.html — ${size} KB`);
