import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';

const [baseUrl, sourceInput, outputDir, widthArg = '390', heightArg = '884'] = process.argv.slice(2);

if (!baseUrl || !sourceInput || !outputDir) {
  throw new Error('Usage: node scripts/capture-pages.mjs <base-url> <source-dir> <output-dir> [width] [height]');
}

const width = Number(widthArg);
const height = Number(heightArg);
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const debugPort = 12000 + (process.pid % 20000);
const chromeProfile = `/tmp/thankfool-chrome-${process.pid}`;
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--hide-scrollbars',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${chromeProfile}`,
    `--remote-debugging-port=${debugPort}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function findPage() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((response) => response.json());
      const page = targets.find((target) => target.type === 'page');
      if (page) return page;
    } catch {}
    await delay(100);
  }
  throw new Error('Chrome DevTools endpoint did not become ready');
}

const page = await findPage();
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let nextId = 0;
const pending = new Map();
socket.addEventListener('message', ({ data }) => {
  const message = JSON.parse(data);
  if (!message.id || !pending.has(message.id)) return;
  const { resolve, reject } = pending.get(message.id);
  pending.delete(message.id);
  if (message.error) reject(new Error(message.error.message));
  else resolve(message.result);
});

function send(method, params = {}) {
  const id = ++nextId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

await mkdir(outputDir, { recursive: true });
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width,
  height,
  deviceScaleFactor: 1,
  mobile: true,
  screenWidth: width,
  screenHeight: height,
});

const screenMapMode = sourceInput.startsWith('--screen-map=');
const routeMode = sourceInput.startsWith('--routes=') || screenMapMode;
let entries;
if (screenMapMode) {
  const markdown = await readFile(sourceInput.slice('--screen-map='.length), 'utf8');
  entries = [...markdown.matchAll(/\([^)]*\/([^/)]+\.html)\)\s*\| `([^`]+)`/g)].map(
    ([, file, route]) => ({
      file,
      route: route.replace(/^\//, '').replaceAll('[id]', 'sample-1'),
    }),
  );
} else if (routeMode) {
  entries = sourceInput.slice('--routes='.length).split(',').map((route) => ({ file: route, route }));
} else {
  entries = (await readdir(sourceInput))
    .filter((file) => file.endsWith('.html'))
    .sort()
    .map((file) => ({ file, route: encodeURIComponent(file) }));
}
for (const { file, route } of entries) {
  const url = routeMode
    ? `${baseUrl.replace(/\/$/, '')}/${route}`
    : `${baseUrl.replace(/\/$/, '')}/${route}`;
  await send('Page.navigate', { url });
  await delay(routeMode ? 800 : 2500);
  const { data } = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
    fromSurface: true,
  });
  const outputName = screenMapMode
    ? file.replace(/\.html$/, '.png')
    : routeMode
    ? `${file.replace(/[^a-z0-9]+/gi, '-') || 'index'}.png`
    : file.replace(/\.html$/, '.png');
  await writeFile(path.join(outputDir, outputName), Buffer.from(data, 'base64'));
  process.stdout.write(`${file}\n`);
}

socket.close();
chrome.kill('SIGTERM');
