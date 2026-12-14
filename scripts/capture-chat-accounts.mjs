import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { createClient } from '@supabase/supabase-js';

const [baseUrl = 'http://127.0.0.1:8083', outputDir = '/tmp/thankfool-chat'] =
  process.argv.slice(2);
const env = Object.fromEntries(
  (await readFile('.env', 'utf8'))
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => {
      const separator = line.indexOf('=');
      return [line.slice(0, separator), line.slice(separator + 1)];
    }),
);

const createTestClient = () =>
  createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });

const sessions = {};
for (const [key, email] of [
  ['test1', 'test1@thankfool.test'],
  ['test2', 'test2@thankfool.test'],
]) {
  const client = createTestClient();
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password: env.EXPO_PUBLIC_DEV_TEST_PASSWORD,
  });
  if (error || !data.session) throw error ?? new Error(`No ${key} session`);
  sessions[key] = data.session;
}

const lookup = createTestClient();
await lookup.auth.setSession({
  access_token: sessions.test1.access_token,
  refresh_token: sessions.test1.refresh_token,
});
const { data: chatId, error: chatError } = await lookup.rpc('get_or_create_chat', {
  post_id: '20000000-0000-0000-0000-000000000009',
});
if (chatError) throw chatError;

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const debugPort = 12000 + (process.pid % 20000);
const chromeProfile = `/tmp/thankfool-chat-chrome-${process.pid}`;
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

const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

async function findPage() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(
        (response) => response.json(),
      );
      const page = targets.find((target) => target.type === 'page');
      if (page) return page;
    } catch {}
    await delay(100);
  }
  throw new Error('Chrome DevTools endpoint did not become ready');
}

try {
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

  const send = (method, params = {}) => {
    const id = ++nextId;
    socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  };
  const evaluate = (expression) =>
    send('Runtime.evaluate', { expression, returnByValue: true }).then(
      (result) => result.result.value,
    );

  async function waitForTexts(texts) {
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const ready = await evaluate(
        texts
          .map((text) => `document.body.innerText.includes(${JSON.stringify(text)})`)
          .join(' && '),
      );
      if (ready) return;
      await delay(250);
    }
    throw new Error(`Timed out waiting for: ${texts.join(', ')}`);
  }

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
  await delay(1200);
  const projectRef = new URL(env.EXPO_PUBLIC_SUPABASE_URL).hostname.split('.')[0];
  const storageKey = `sb-${projectRef}-auth-token`;

  for (const [key, otherName] of [
    ['test1', 'Maya'],
    ['test2', 'Aakash'],
  ]) {
    await evaluate(
      `localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(
        JSON.stringify(sessions[key]),
      )})`,
    );
    await send('Page.navigate', { url: `${baseUrl}/chat/${chatId}` });
    await waitForTexts([
      otherName,
      'Fresh fruit to share',
      'Hi Maya, is the fruit still available?',
      'Yes, it is. You can have it.',
      'I’ll keep it aside for you.',
    ]);
    await delay(500);
    const screenshot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
      fromSurface: true,
    });
    await writeFile(
      path.join(outputDir, `chat-${key}.png`),
      Buffer.from(screenshot.data, 'base64'),
    );
  }

  socket.close();
  process.stdout.write(`chat-test1.png\nchat-test2.png\n${chatId}\n`);
} finally {
  chrome.kill('SIGTERM');
}
