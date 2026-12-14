import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { createClient } from '@supabase/supabase-js';

const [
  postId,
  note,
  baseUrl = 'http://127.0.0.1:8083',
  outputDir = '/tmp/thankfool-posting',
] = process.argv.slice(2);
if (!postId || !note) throw new Error('Pass a post id and note');

const env = Object.fromEntries(
  (await readFile('.env', 'utf8'))
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const separator = line.indexOf('=');
      return [line.slice(0, separator), line.slice(separator + 1)];
    }),
);
const client = createClient(
  env.EXPO_PUBLIC_SUPABASE_URL,
  env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false } },
);
const { data, error } = await client.auth.signInWithPassword({
  email: 'test2@thankfool.test',
  password: env.EXPO_PUBLIC_DEV_TEST_PASSWORD,
});
if (error || !data.session) throw error ?? new Error('No test2 session');

const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));
const debugPort = 12000 + (process.pid % 20000);
const chrome = spawn(
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  [
    '--headless=new',
    '--hide-scrollbars',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=/tmp/thankfool-post-result-${process.pid}`,
    `--remote-debugging-port=${debugPort}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

let socket;
try {
  let page;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(
        (response) => response.json(),
      );
      page = targets.find((target) => target.type === 'page');
      if (page) break;
    } catch {}
    await delay(100);
  }
  if (!page) throw new Error('Chrome did not start');

  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener('message', ({ data: messageData }) => {
    const message = JSON.parse(messageData);
    if (!message.id || !pending.has(message.id)) return;
    const promise = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) promise.reject(new Error(message.error.message));
    else promise.resolve(message.result);
  });
  const send = (method, params = {}) => {
    const id = ++nextId;
    socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  };
  const evaluate = (expression) =>
    send('Runtime.evaluate', { expression, returnByValue: true }).then(
      (result) => result.result.value,
    );
  const waitFor = async (expression, description) => {
    for (let attempt = 0; attempt < 160; attempt += 1) {
      if (await evaluate(expression)) return;
      await delay(250);
    }
    const visibleText = await evaluate('document.body.innerText');
    throw new Error(`Timed out waiting for ${description}. Visible text: ${visibleText}`);
  };
  const clickText = async (text) => {
    await evaluate(`(() => {
      const element = [...document.querySelectorAll('div, span, button')]
        .filter((candidate) => candidate.innerText?.trim() === ${JSON.stringify(text)})
        .sort((left, right) => left.childElementCount - right.childElementCount)[0];
      element?.click();
    })()`);
  };
  const capture = async (filename) => {
    const result = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
      fromSurface: true,
    });
    await writeFile(path.join(outputDir, filename), Buffer.from(result.data, 'base64'));
  };

  await mkdir(outputDir, { recursive: true });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 884,
    deviceScaleFactor: 1,
    mobile: true,
    screenWidth: 390,
    screenHeight: 884,
  });
  await send('Page.navigate', { url: `${baseUrl}/dev-login` });
  await waitFor('document.body.innerText.length > 0', 'the app shell');
  const projectRef = new URL(env.EXPO_PUBLIC_SUPABASE_URL).hostname.split('.')[0];
  await evaluate(
    `localStorage.setItem(${JSON.stringify(`sb-${projectRef}-auth-token`)}, ${JSON.stringify(
      JSON.stringify(data.session),
    )})`,
  );
  await send('Page.navigate', { url: `${baseUrl}/search` });
  await waitFor(`document.body.innerText.includes('Downtown San Jose')`, 'the preset');
  await clickText('Downtown San Jose');
  await waitFor(
    `document.querySelector('[aria-label="Development latitude"]')?.value === '37.3382' && document.querySelector('[aria-label="Development longitude"]')?.value === '-121.8863'`,
    'the downtown coordinates',
  );
  await delay(500);
  await clickText('Apply');
  await waitFor(`document.body.innerText.includes(${JSON.stringify(note)})`, 'the post');
  await waitFor(
    `[...document.images].some((image) => image.src.includes('/post-photos/') && image.complete && image.naturalWidth > 0)`,
    'the Nearby photo',
  );
  await evaluate('window.scrollTo(0, 0)');
  await delay(500);
  await capture('nearby-test2-new-post.png');

  await clickText(note);
  await waitFor(`document.body.innerText.includes(${JSON.stringify(note)})`, 'Give Detail');
  await waitFor(
    `[...document.images].some((image) => image.src.includes('/post-photos/') && image.complete && image.naturalWidth > 0)`,
    'the detail photo',
  );
  await delay(500);
  await capture('give-detail-test2.png');
  process.stdout.write('nearby-test2-new-post.png\ngive-detail-test2.png\n');
} finally {
  socket?.close();
  chrome.kill('SIGTERM');
}
