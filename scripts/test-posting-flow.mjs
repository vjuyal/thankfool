import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { createClient } from '@supabase/supabase-js';

const [baseUrl = 'http://127.0.0.1:8083', outputDir = '/tmp/thankfool-posting'] =
  process.argv.slice(2);
const note = 'Fresh bread for a neighbor';
const photoPath = path.resolve('assets/stitch/welcome-fresh-bread.jpg');
const downtown = { lat: 37.3382, lng: -121.8863 };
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

const delay = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));
const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const debugPort = 12000 + (process.pid % 20000);
const chromeProfile = `/tmp/thankfool-posting-chrome-${process.pid}`;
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

  async function waitFor(expression, description, attempts = 120) {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      if (await evaluate(expression)) return;
      await delay(250);
    }
    const visibleText = await evaluate('document.body.innerText');
    throw new Error(`Timed out waiting for ${description}. Visible text: ${visibleText}`);
  }

  async function clickText(text) {
    const clicked = await evaluate(`(() => {
      const element = [...document.querySelectorAll('div, span, button')]
        .filter((candidate) => candidate.innerText?.trim() === ${JSON.stringify(text)})
        .sort((left, right) => left.childElementCount - right.childElementCount)[0];
      if (!element) return false;
      element.click();
      return true;
    })()`);
    if (!clicked) throw new Error(`Could not click ${text}`);
  }

  async function setSession(key) {
    const projectRef = new URL(env.EXPO_PUBLIC_SUPABASE_URL).hostname.split('.')[0];
    const storageKey = `sb-${projectRef}-auth-token`;
    await send('Page.navigate', { url: `${baseUrl}/dev-login` });
    await waitFor('document.body.innerText.length > 0', 'the app shell');
    await evaluate(
      `localStorage.setItem(${JSON.stringify(storageKey)}, ${JSON.stringify(
        JSON.stringify(accounts[key].session),
      )})`,
    );
  }

  async function chooseDowntown() {
    await waitFor(
      `document.body.innerText.includes('Downtown San Jose')`,
      'the downtown development preset',
    );
    await clickText('Downtown San Jose');
    await waitFor(
      `document.querySelector('[aria-label="Development latitude"]')?.value === '37.3382' && document.querySelector('[aria-label="Development longitude"]')?.value === '-121.8863'`,
      'the downtown coordinates',
    );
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
  await send('DOM.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 884,
    deviceScaleFactor: 1,
    mobile: true,
    screenWidth: 390,
    screenHeight: 884,
  });

  await setSession('test1');
  await send('Page.navigate', { url: `${baseUrl}/search` });
  await chooseDowntown();
  await clickText('Posts');
  await waitFor(
    `document.body.innerText.includes('Share a give or ask nearby.') && !document.body.innerText.includes('Finish selfie')`,
    'the unlocked development post form',
  );

  const noteSet = await evaluate(`(() => {
    const input = document.querySelector('[aria-label="Post note"]');
    if (!input) return false;
    const prototype = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, ${JSON.stringify(note)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  if (!noteSet) throw new Error('Could not fill the post note');
  await waitFor(
    `document.body.innerText.includes('${160 - note.length} left')`,
    'the remaining character count',
  );

  await clickText('Photo');
  await waitFor(
    `document.querySelector('input[type="file"]') !== null`,
    'the photo file input',
  );
  const documentNode = await send('DOM.getDocument');
  const fileNode = await send('DOM.querySelector', {
    nodeId: documentNode.root.nodeId,
    selector: 'input[type="file"]',
  });
  if (!fileNode.nodeId) throw new Error('Photo file input was not found');
  await send('DOM.setFileInputFiles', { files: [photoPath], nodeId: fileNode.nodeId });
  await waitFor(`document.body.innerText.includes('1 of 3')`, 'the selected photo');
  await evaluate('window.scrollTo(0, 0)');
  await delay(300);
  await capture('post-form-filled.png');

  await clickText('Post give');
  await waitFor(
    `location.pathname.startsWith('/detail/') && document.body.innerText.includes(${JSON.stringify(note)})`,
    'the new post detail',
    160,
  );
  const postId = await evaluate(`location.pathname.split('/').pop()`);
  if (!postId) throw new Error('New post id was not found');

  await setSession('test2');
  await send('Page.navigate', { url: `${baseUrl}/search` });
  await chooseDowntown();
  await waitFor(
    `document.body.innerText.includes(${JSON.stringify(note)})`,
    'the new give in test2 Nearby',
    160,
  );
  await waitFor(
    `[...document.images].some((image) => image.src.includes('/post-photos/') && image.complete && image.naturalWidth > 0)`,
    'the new Nearby photo',
  );
  await evaluate('window.scrollTo(0, 0)');
  await delay(300);
  await capture('nearby-test2-new-post.png');

  await clickText(note);
  await waitFor(
    `location.pathname === '/detail/${postId}' && document.body.innerText.includes(${JSON.stringify(note)})`,
    'the new Give Detail as test2',
  );
  await waitFor(
    `[...document.images].some((image) => image.src.includes('/post-photos/') && image.complete && image.naturalWidth > 0)`,
    'the new Give Detail photo',
  );
  await evaluate('window.scrollTo(0, 0)');
  await delay(300);
  await capture('give-detail-test2.png');

  await setSession('test1');
  await send('Page.navigate', { url: `${baseUrl}/post` });
  await waitFor(
    `document.body.innerText.includes('Your posts') && document.body.innerText.includes(${JSON.stringify(note)})`,
    'the new give in test1 Posts',
  );

  const { data: post, error: postError } = await accounts.test1.client
    .from('posts')
    .select('id, user_id, note, photo_url, status')
    .eq('id', postId)
    .single();
  if (postError) throw postError;
  if (post.note !== note || post.status !== 'open' || !post.photo_url) {
    throw new Error('Stored post did not match the submitted give');
  }

  const { data: nearby, error: nearbyError } = await accounts.test2.client.rpc(
    'nearby_posts',
    { lat: downtown.lat, lng: downtown.lng, radius_km: 3 },
  );
  if (nearbyError) throw nearbyError;
  const nearbyPost = nearby.find((candidate) => candidate.id === postId);
  if (!nearbyPost || nearbyPost.photo_url !== post.photo_url) {
    throw new Error('New post or photo was missing from test2 Nearby');
  }
  const photoResponse = await fetch(post.photo_url);
  if (!photoResponse.ok) throw new Error(`Public post photo returned ${photoResponse.status}`);

  process.stdout.write(
    `${JSON.stringify(
      {
        postId,
        note,
        photoUrl: post.photo_url,
        test2DistanceM: nearbyPost.distance_m,
        screenshots: [
          'post-form-filled.png',
          'nearby-test2-new-post.png',
          'give-detail-test2.png',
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
