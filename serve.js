/**
 * serve.js — HTTPS-сервер с самоподписанным сертификатом
 *
 * Запуск:  node serve.js
 * Откроет: https://localhost:3000
 *
 * При первом открытии браузер покажет предупреждение о сертификате —
 * нажмите «Продолжить» (или «Advanced → Proceed»).
 */

const https = require('https');
const fs    = require('fs');
const path  = require('path');
const url   = require('url');
const os    = require('os');
const forge = require('node-forge');

const PORT = 3000;
const ROOT = __dirname;

// ── Собираем все локальные IPv4-адреса для SAN ────────────────────
function localIPs() {
  const ips = ['127.0.0.1'];
  Object.values(os.networkInterfaces()).forEach(list =>
    list.forEach(i => { if (i.family === 'IPv4' && !i.internal) ips.push(i.address); })
  );
  return ips;
}

// ── Генерируем сертификат через node-forge напрямую ───────────────
process.stdout.write('  Generating RSA-2048 certificate...\n');

const keys = forge.pki.rsa.generateKeyPair(2048);
const cert = forge.pki.createCertificate();

cert.publicKey   = keys.publicKey;
cert.serialNumber = Date.now().toString(16);

const now = new Date();
cert.validity.notBefore = now;
cert.validity.notAfter  = new Date(now);
cert.validity.notAfter.setFullYear(now.getFullYear() + 1);

const dn = [{ name: 'commonName', value: 'localhost' }];
cert.setSubject(dn);
cert.setIssuer(dn);

const altNames = [
  { type: 2, value: 'localhost' },               // DNS:localhost
  ...localIPs().map(ip => ({ type: 7, ip })),    // IP:x.x.x.x
];

cert.setExtensions([
  { name: 'basicConstraints', cA: false },
  { name: 'keyUsage',    digitalSignature: true, keyEncipherment: true },
  { name: 'extKeyUsage', serverAuth: true },
  { name: 'subjectAltName', altNames },
]);

cert.sign(keys.privateKey, forge.md.sha256.create());

const pems = {
  private: forge.pki.privateKeyToPem(keys.privateKey),
  cert:    forge.pki.certificateToPem(cert),
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png':  'image/png',
  '.ico':  'image/x-icon',
  '.svg':  'image/svg+xml',
  '.txt':  'text/plain; charset=utf-8',
};

// ── Request handler ───────────────────────────────────────────────
function handler(req, res) {
  const parsedUrl = url.parse(req.url);
  let filePath    = path.join(ROOT, parsedUrl.pathname);

  // Directory → index.html
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  // Security: stay within ROOT
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('403 Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end(`404 Not Found: ${parsedUrl.pathname}`);
      return;
    }

    const ext      = path.extname(filePath).toLowerCase();
    const mimeType = MIME[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type':    mimeType,
      'Permissions-Policy': 'camera=*, microphone=*',
    });
    res.end(data);
  });
}

// ── Start HTTPS server ────────────────────────────────────────────
const server = https.createServer({
  key:        pems.private,
  cert:       pems.cert,
  minVersion: 'TLSv1.2',
}, handler);

server.listen(PORT, '0.0.0.0', () => {
  const addrs = ['localhost'];
  Object.values(os.networkInterfaces()).forEach(list =>
    list.forEach(i => { if (i.family === 'IPv4' && !i.internal) addrs.push(i.address); })
  );

  console.log(`\n  Citrix UCSDK Camera Test  [HTTPS]\n`);
  addrs.forEach(a => console.log(`  https://${a}:${PORT}`));
  console.log(`\n  ! Browser will show a certificate warning — click Advanced -> Proceed.\n`);
  console.log(`  Press Ctrl+C to stop\n`);
});
