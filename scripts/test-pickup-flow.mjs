import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { createClient } from '@supabase/supabase-js';

const [baseUrl = 'http://127.0.0.1:8084', outputDir = '/tmp/thankfool-pickup'] =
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

const accounts = {};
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
  accounts[key] = { client, session: data.session };
}

const { data: chatId, error: chatError } = await accounts.test1.client.rpc(
  'get_or_create_chat',
  { post_id: '20000000-0000-0000-0000-000000000009' },
);
if (chatError || !chatId) throw chatError ?? new Error('Chat was not found');

async function getState(client) {
  const { data, error } = await client
    .rpc('get_chat_pickup_state', { chat_id: chatId })
    .single();
  if (error) throw error;
  return data;
}

const initialState = await getState(accounts.test2.client);
if (initialState.post_status !== 'open') {
  throw new Error(`Fresh fruit must be open before this one-way test; found ${initialState.post_status}`);
}

const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const debugPort = 12000 + (process.pid % 20000);
const chromeProfile = `/tmp/thankfool-pickup-chrome-${process.pid}`;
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

let socket;
try {
  const page = await findPage();
  socket = new WebSocket(page.webSocketDebuggerUrl);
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
    send('Runtime.evaluate', { expression, returnByValue: true }).then((result) => {
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.text ?? 'Browser evaluation failed');
      }
      return result.result.value;
    });

  async function waitFor(expression, description) {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (await evaluate(expression)) return;
      await delay(250);
    }
    const visibleText = await evaluate('document.body.innerText');
    throw new Error(`Timed out waiting for ${description}. Visible text: ${visibleText}`);
  }

  const projectRef = new URL(env.EXPO_PUBLIC_SUPABASE_URL).hostname.split('.')[0];
  const storageKey = `sb-${projectRef}-auth-token`;

  async function openChatAs(key, expectedTexts) {
    await send('Page.navigate', { url: `${baseUrl}/dev-login` });
    await waitFor('document.body.innerText.length > 0', 'the app shell');
    await evaluate(
      `localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(
        JSON.stringify(accounts[key].session),
      )})`,
    );
    await send('Page.navigate', { url: `${baseUrl}/chat/${chatId}` });
    const expression = expectedTexts
      .map((text) => `document.body.innerText.includes(${JSON.stringify(text)})`)
      .join(' && ');
    await waitFor(expression, expectedTexts.join(', '));
    await delay(300);
  }

  async function capture(filename) {
    const screenshot = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
      fromSurface: true,
    });
    await writeFile(path.join(outputDir, filename), Buffer.from(screenshot.data, 'base64'));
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

  // Prove the new UI and read RPC are available before starting the one-way state change.
  await openChatAs('test1', ['Maya', 'Waiting for the giver.']);

  const receivedByTest1 = [];
  const receivedByTest2 = [];
  await accounts.test1.client.realtime.setAuth(accounts.test1.session.access_token);
  await accounts.test2.client.realtime.setAuth(accounts.test2.session.access_token);

  async function subscribe(client, key, target) {
    return new Promise((resolve, reject) => {
      const channel = client
        .channel(`pickup-test:${key}:${chatId}:${Date.now()}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `chat_id=eq.${chatId}`,
          },
          (payload) => target.push(payload.new),
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') resolve(channel);
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            reject(new Error(`${key} Realtime subscription failed: ${status}`));
          }
        });
    });
  }

  const test1Channel = await subscribe(
    accounts.test1.client,
    'test1',
    receivedByTest1,
  );
  const test2Channel = await subscribe(
    accounts.test2.client,
    'test2',
    receivedByTest2,
  );

  const waitForRealtime = async (messages, body) => {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      if (messages.some((message) => message.body === body)) return;
      await delay(250);
    }
    throw new Error(`Realtime did not deliver: ${body}`);
  };

  const reserveResult = await accounts.test2.client.rpc('reserve_post', {
    chat_id: chatId,
  });
  if (reserveResult.error) throw reserveResult.error;
  await waitForRealtime(receivedByTest1, 'Aakash is getting this.');

  const reservedTest1 = await getState(accounts.test1.client);
  const reservedTest2 = await getState(accounts.test2.client);
  if (
    reservedTest1.post_status !== 'reserved' ||
    reservedTest1.viewer_role !== 'claimer' ||
    reservedTest2.post_status !== 'reserved' ||
    reservedTest2.viewer_role !== 'giver'
  ) {
    throw new Error('Reserved state was not visible to both chat members');
  }

  await openChatAs('test1', [
    'Maya',
    'Aakash is getting this.',
    'Reserved for you',
  ]);
  await capture('reserved-test1.png');
  await openChatAs('test2', [
    'Aakash',
    'Aakash is getting this.',
    'Reserved for Aakash',
    'Confirm pickup',
  ]);
  await capture('reserved-test2.png');

  const confirmResult = await accounts.test2.client.rpc('confirm_pickup', {
    chat_id: chatId,
  });
  if (confirmResult.error) throw confirmResult.error;
  await waitForRealtime(receivedByTest1, 'Marked as picked up.');

  const pickedUpTest1 = await getState(accounts.test1.client);
  const pickedUpTest2 = await getState(accounts.test2.client);
  if (
    pickedUpTest1.post_status !== 'picked_up' ||
    pickedUpTest2.post_status !== 'picked_up'
  ) {
    throw new Error('Picked-up state was not visible to both chat members');
  }

  await openChatAs('test1', ['Maya', 'Marked as picked up.', 'Say thanks']);
  const clickedThanks = await evaluate(`(() => {
    const button = [...document.querySelectorAll('[role="button"]')]
      .find((element) => element.innerText.includes('Say thanks'));
    if (!button) return false;
    button.click();
    return true;
  })()`);
  if (!clickedThanks) throw new Error('Say thanks button was not clickable');
  await waitFor(
    `document.querySelector('[aria-label="Message"]')?.value === 'Thank you!'`,
    'the prefilled Thank you message',
  );
  const clickedSend = await evaluate(`(() => {
    const button = document.querySelector('[aria-label="Send message"]');
    if (!button) return false;
    button.click();
    return true;
  })()`);
  if (!clickedSend) throw new Error('Send message button was not clickable');
  await waitForRealtime(receivedByTest2, 'Thank you!');
  await waitFor(
    `document.body.innerText.includes('Thank you!')`,
    'the sent Thank you message',
  );
  await capture('picked-up-test1.png');

  await openChatAs('test2', ['Aakash', 'Marked as picked up.', 'Thank you!']);
  await capture('picked-up-test2.png');

  await accounts.test1.client.removeChannel(test1Channel);
  await accounts.test2.client.removeChannel(test2Channel);

  process.stdout.write(
    `${JSON.stringify(
      {
        chatId,
        reserved: { test1: reservedTest1, test2: reservedTest2 },
        pickedUp: { test1: pickedUpTest1, test2: pickedUpTest2 },
        screenshots: [
          'reserved-test1.png',
          'reserved-test2.png',
          'picked-up-test1.png',
          'picked-up-test2.png',
        ],
      },
      null,
      2,
    )}\n`,
  );
} finally {
  socket?.close();
  chrome.kill('SIGTERM');
}
