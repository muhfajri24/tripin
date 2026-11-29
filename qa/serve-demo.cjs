// Serve the tested React build and proxy its API through one phone-accessible origin.
// Usage: node qa/serve-demo.cjs (backend on 127.0.0.1:8011, port 8020 by default).
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../frontend/build');
const port = Number(process.env.TRIPIN_DEMO_PORT || 8020);
const apiPort = Number(process.env.TRIPIN_API_PORT || 8011);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (pathname.startsWith('/api/v1/')) {
    const upstream = http.request({ hostname: '127.0.0.1', port: apiPort,
      method: req.method, path: req.url, headers: { ...req.headers, host: `127.0.0.1:${apiPort}` } },
    (answer) => {
      res.writeHead(answer.statusCode, answer.headers);
      answer.pipe(res);
    });
    upstream.setTimeout(75000, () => upstream.destroy(new Error('API timeout')));
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'API Tripin belum dapat dihubungi.' } }));
    });
    req.pipe(upstream);
    return;
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405).end();
    return;
  }
  let file;
  try { file = path.resolve(root, `.${decodeURIComponent(pathname)}`); }
  catch { res.writeHead(400).end(); return; }
  if (!file.startsWith(`${root}${path.sep}`) && file !== root) {
    res.writeHead(403).end();
    return;
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) file = path.join(root, 'index.html');
  res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream',
    'cache-control': 'no-store' });
  if (req.method === 'HEAD') res.end();
  else fs.createReadStream(file).pipe(res);
}).listen(port, '0.0.0.0', () => console.log(`Tripin demo listening on ${port}`));
