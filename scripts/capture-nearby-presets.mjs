import { createClient } from '@supabase/supabase-js';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';

const [baseUrl = 'http://127.0.0.1:8083', outputDir = '/tmp/thankfool-presets'] =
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

const supabase = createClient(
  env.EXPO_PUBLIC_SUPABASE_URL,
  env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: false } },
);
const { data: auth, error: authError } = await supabase.auth.signInWithPassword({
  email: 'test1@thankfool.test',
  password: env.EXPO_PUBLIC_DEV_TEST_PASSWORD,
});
if (authError || !auth.session) throw authError ?? new Error('No test1 session');

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const debugPort = 12000 + (process.pid % 20000);
const chromeProfile = `/tmp/thankfool-preset-chrome-${process.pid}`;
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

  async function waitForText(text, absentText) {
    for (let attempt = 0; attempt < 60; attempt += 1) {
      const ready = await evaluate(
        `document.body.innerText.includes(${JSON.stringify(text)}) && ${
          absentText
            ? `!document.body.innerText.includes(${JSON.stringify(absentText)})`
            : 'true'
        }`,
      );
      if (ready) return;
      await delay(250);
    }
    throw new Error(`Timed out waiting for ${text}`);
  }

  async function clickText(text) {
    const clicked = await evaluate(`(() => {
      const label = [...document.querySelectorAll('*')]
        .find((candidate) =>
          candidate.children.length === 0 &&
          candidate.textContent.trim() === ${JSON.stringify(text)}
        );
      if (!label) return false;
      const target = label.closest('[role="button"], button, [tabindex]') ?? label.parentElement;
      if (!target) return false;
      target.click();
      return true;
    })()`);
    if (!clicked) throw new Error(`Could not find button: ${text}`);
  }

  async function waitForFields(lat, lng) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const values = await evaluate(`({
        lat: document.querySelector('[aria-label="Development latitude"]')?.value,
        lng: document.querySelector('[aria-label="Development longitude"]')?.value,
      })`);
      if (values?.lat === lat && values?.lng === lng) return;
      await delay(100);
    }
    throw new Error(`Preset fields did not update to ${lat}, ${lng}`);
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
  await send('Browser.grantPermissions', {
    origin: baseUrl,
    permissions: ['geolocation'],
  });
  await send('Emulation.setGeolocationOverride', {
    latitude: 37.3382,
    longitude: -121.8863,
    accuracy: 100,
  });

  await send('Page.navigate', { url: `${baseUrl}/dev-login` });
  await delay(1500);
  const projectRef = new URL(env.EXPO_PUBLIC_SUPABASE_URL).hostname.split('.')[0];
  await evaluate(
    `localStorage.setItem(${JSON.stringify(`sb-${projectRef}-auth-token`)}, ${JSON.stringify(
      JSON.stringify(auth.session),
    )})`,
  );
  await send('Page.navigate', { url: `${baseUrl}/search` });
  await waitForText('DEV LOCATION');

  await clickText('Downtown San Jose');
  await waitForFields('37.3382', '-121.8863');
  await waitForText('Fresh fruit to share');
  let screenshot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
    fromSurface: true,
  });
  await writeFile(
    path.join(outputDir, 'nearby-downtown.png'),
    Buffer.from(screenshot.data, 'base64'),
  );

  await clickText('5 km north');
  await waitForFields('37.3832', '-121.8863');
  await waitForText('Company for a short walk', 'Fresh fruit to share');
  screenshot = await send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: false,
    fromSurface: true,
  });
  await writeFile(
    path.join(outputDir, 'nearby-five-km.png'),
    Buffer.from(screenshot.data, 'base64'),
  );

  socket.close();
  process.stdout.write('nearby-downtown.png\nnearby-five-km.png\n');
} finally {
  chrome.kill('SIGTERM');
}
