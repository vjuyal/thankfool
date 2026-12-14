import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';

import { createClient } from '@supabase/supabase-js';

const [baseUrl = 'http://127.0.0.1:8083'] = process.argv.slice(2);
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
const { data: auth, error: authError } = await client.auth.signInWithPassword({
  email: 'test1@thankfool.test',
  password: env.EXPO_PUBLIC_DEV_TEST_PASSWORD,
});
if (authError || !auth.session) throw authError ?? new Error('No test1 session');

const { data: waterPoints, error: waterError } = await client.rpc(
  'nearby_water_points',
  { lat: 37.3382, lng: -121.8863, radius_km: 3 },
);
if (waterError) throw waterError;
if (waterPoints.length !== 3) {
  throw new Error(`Expected three water points, found ${waterPoints.length}`);
}

const expectedTypes = new Map([
  ['Market Street Pantry', ['bottled', 'filtered']],
  ['Guadalupe Welcome Desk', ['tap']],
  ['Northside Community Library', ['filtered']],
]);
for (const point of waterPoints) {
  if (JSON.stringify(point.water_types) !== JSON.stringify(expectedTypes.get(point.name))) {
    throw new Error(`Unexpected water types for ${point.name}`);
  }
  if (point.owner_notes.length < 3 || point.owner_notes.length > 4) {
    throw new Error(`Unexpected owner note count for ${point.name}`);
  }
}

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
    `--user-data-dir=/tmp/thankfool-water-layer-${process.pid}`,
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
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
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
  const waitFor = async (expression, description, attempts = 120) => {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      if (await evaluate(expression)) return;
      await delay(250);
    }
    const visibleText = await evaluate('document.body.innerText');
    throw new Error(`Timed out waiting for ${description}. Visible text: ${visibleText}`);
  };
  const clickText = async (text) => {
    const clicked = await evaluate(`(() => {
      const element = [...document.querySelectorAll('div, span, button')]
        .filter((candidate) => candidate.innerText?.trim() === ${JSON.stringify(text)})
        .sort((left, right) => left.childElementCount - right.childElementCount)[0];
      if (!element) return false;
      element.click();
      return true;
    })()`);
    if (!clicked) throw new Error(`Could not click ${text}`);
  };
  const clickLabel = async (label) => {
    const clicked = await evaluate(`(() => {
      const element = document.querySelector('[aria-label=${JSON.stringify(label)}]');
      if (!element) return false;
      element.click();
      return true;
    })()`);
    if (!clicked) throw new Error(`Could not click ${label}`);
  };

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
      JSON.stringify(auth.session),
    )})`,
  );
  await send('Page.navigate', { url: `${baseUrl}/search` });
  await waitFor(`document.body.innerText.includes('Downtown San Jose')`, 'the preset');
  await clickText('Downtown San Jose');
  await waitFor(
    `document.querySelector('[aria-label="Development latitude"]')?.value === '37.3382'`,
    'the downtown override',
  );
  await delay(500);
  await clickText('Apply');
  await waitFor(`document.body.innerText.includes('Near you')`, 'Nearby');

  const categoryLabels = await evaluate(`[
    ...document.querySelectorAll('[role="button"]')
  ].map((element) => element.innerText.trim()).filter((label) =>
    ['All', 'Food', 'Water', 'Clothes', 'Events', 'Company'].includes(label)
  )`);
  if (JSON.stringify(categoryLabels) !== JSON.stringify(['All', 'Food', 'Clothes'])) {
    throw new Error(`Unexpected category row: ${categoryLabels.join(', ')}`);
  }

  await clickLabel('Show map');
  await waitFor(
    `document.querySelector('[aria-label="Toggle Water layer"]') !== null`,
    'the Water layer control',
  );
  const defaultPinCount = await evaluate(
    `document.querySelectorAll('[aria-label^="Select "]').length`,
  );
  if (defaultPinCount !== 0) throw new Error('Water pins were visible by default');

  await clickLabel('Toggle Water layer');
  await waitFor(
    `document.querySelectorAll('[aria-label^="Select "]').length === 3`,
    'three water pins',
  );
  await clickLabel('Select Market Street Pantry');
  await waitFor(
    `document.body.innerText.includes('Market Street Pantry') && (document.body.innerText.includes('open now, until') || document.body.innerText.includes('closed now, opens'))`,
    'the selected water label',
  );
  await clickLabel('Open Market Street Pantry');
  await waitFor(
    `document.body.innerText.includes('WATER') && document.body.innerText.includes('Bottled') && document.body.innerText.includes('Filtered') && document.body.innerText.includes('HOW') && document.body.innerText.includes('Refill my bottle') && document.body.innerText.includes('Take a bottle') && document.body.innerText.includes('FROM THE OWNER') && document.body.innerText.includes('Use the side entrance on Market Street.')`,
    'the water point sheet',
  );
  await clickLabel('Close');

  await clickText('Posts');
  await waitFor(`document.body.innerText.includes('Share a give or ask nearby.')`, 'Posts');
  await clickText('Nearby');
  await waitFor(`document.body.innerText.includes('Near you')`, 'Nearby after tab change');
  await clickLabel('Show map');
  await waitFor(
    `document.querySelectorAll('[aria-label^="Select "]').length === 3`,
    'the persisted Water layer',
  );
  await clickLabel('Toggle Water layer');
  await waitFor(
    `document.querySelectorAll('[aria-label^="Select "]').length === 0`,
    'hidden water pins',
  );

  process.stdout.write(
    `${JSON.stringify(
      {
        categoryLabels,
        waterPointNames: waterPoints.map((point) => point.name),
        defaultOff: true,
        pinsVisibleWhenOn: 3,
        sheetVerified: true,
        persistedAcrossTabChange: true,
        pinsHiddenWhenOff: true,
      },
      null,
      2,
    )}\n`,
  );
} finally {
  socket?.close();
  chrome.kill('SIGTERM');
}
