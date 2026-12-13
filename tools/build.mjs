import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
const files = [
  'index.html',
  'about.html',
  'terms.html',
  'privacy.html',
  'delete-account.html',
  'site.css',
  'app.js',
  'workspace.js',
  'audio.js',
  'connections.js',
  'return.html',
  'return.js',
  'domain.js',
  'imports.js',
  'store.js',
  'auth.js',
  'style.css',
  'manifest.webmanifest',
  'icon.svg',
];
const output = new URL('../dist/', import.meta.url);
await mkdir(output, { recursive: true });
const hash = createHash('sha256');
for (const name of files) {
  const source = await readFile(new URL('../app/' + name, import.meta.url), 'utf8');
  if (name.endsWith('.js')) new Script(source, { filename: name });
  if (name === 'manifest.webmanifest') JSON.parse(source);
  hash.update(source);
  await writeFile(new URL(name, output), source);
}
const version = hash.digest('hex').slice(0, 16);
const template = await readFile(new URL('./worker.js', import.meta.url), 'utf8');
await writeFile(
  new URL('worker.js', output),
  template
    .replace('__CACHE_KEY__', version)
    .replace('__FILES__', JSON.stringify(files.map((x) => './' + x))),
);
for (const entry of await readdir(output))
  if (![...files, 'worker.js'].includes(entry)) throw Error('Unexpected build output ' + entry);
console.log('Built ' + files.length + ' app files and offline worker ' + version);
