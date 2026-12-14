import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

const [directory = 'dist', portValue = '8090'] = process.argv.slice(2);
const root = path.resolve(directory);
const port = Number(portValue);
const mimeTypes = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.webp': 'image/webp',
};

createServer(async (request, response) => {
  const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  const requested = path.resolve(root, `.${pathname}`);
  let file = path.join(root, 'index.html');

  if (requested.startsWith(`${root}${path.sep}`)) {
    try {
      if ((await stat(requested)).isFile()) file = requested;
    } catch {}
  }

  response.setHeader('Content-Type', mimeTypes[path.extname(file)] ?? 'application/octet-stream');
  createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => {
  process.stdout.write(`Serving ${root} at http://127.0.0.1:${port}\n`);
});
