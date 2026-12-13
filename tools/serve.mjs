import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const types = {
  html: 'text/html',
  js: 'text/javascript',
  webmanifest: 'application/manifest+json',
  svg: 'image/svg+xml',
  css: 'text/css',
};
const port = Number(process.env.PORT || 4173);
createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  const file = path === '/' ? 'index.html' : path.slice(1);
  const type = types[file.split('.').at(-1)];
  try {
    if (!/^[a-z0-9-]+\.[a-z]+$/.test(file) || !type) throw Error();
    const content = await readFile(new URL('../dist/' + file, import.meta.url));
    res.writeHead(200, {
      'Content-Type': type + '; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(port, '127.0.0.1', () => console.log('Closing the Loops at http://127.0.0.1:' + port));
