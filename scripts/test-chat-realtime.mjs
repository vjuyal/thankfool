import { readFile } from 'node:fs/promises';

import { createClient } from '@supabase/supabase-js';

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

if (!env.EXPO_PUBLIC_DEV_TEST_PASSWORD) throw new Error('Set EXPO_PUBLIC_DEV_TEST_PASSWORD in your local .env file.');

const test1 = createTestClient();
const test2 = createTestClient();
for (const [client, email] of [
  [test1, 'test1@thankfool.test'],
  [test2, 'test2@thankfool.test'],
]) {
  const { error } = await client.auth.signInWithPassword({
    email,
    password: env.EXPO_PUBLIC_DEV_TEST_PASSWORD,
  });
  if (error) throw error;
}

const { data: chatId, error: chatError } = await test1.rpc('get_or_create_chat', {
  post_id: '20000000-0000-0000-0000-000000000009',
});
if (chatError) throw chatError;

const received = [];
let subscribed;
const test1Session = (await test1.auth.getSession()).data.session;
if (!test1Session) throw new Error('Missing test1 session');
await test1.realtime.setAuth(test1Session.access_token);
const ready = new Promise((resolve, reject) => {
  subscribed = test1
    .channel(`realtime-test:${chatId}:${Date.now()}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `chat_id=eq.${chatId}`,
      },
      (payload) => received.push(payload.new),
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') resolve();
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        reject(new Error(`Realtime subscription failed: ${status}`));
      }
    });
});

await ready;

const test1User = (await test1.auth.getUser()).data.user;
const test2User = (await test2.auth.getUser()).data.user;
if (!test1User || !test2User) throw new Error('Missing test user session');

const first = await test1
  .from('messages')
  .insert({
    chat_id: chatId,
    sender_id: test1User.id,
    body: 'Is pickup this evening okay?',
  })
  .select('id')
  .single();
if (first.error) throw first.error;

const second = await test2
  .from('messages')
  .insert({
    chat_id: chatId,
    sender_id: test2User.id,
    body: 'Yes, that works for me.',
  })
  .select('id')
  .single();
if (second.error) throw second.error;

for (let attempt = 0; attempt < 40; attempt += 1) {
  if (
    received.some((message) => message.id === first.data.id) &&
    received.some((message) => message.id === second.data.id)
  ) {
    break;
  }
  await new Promise((resolve) => setTimeout(resolve, 250));
}

const receivedIds = new Set(received.map((message) => message.id));
if (!receivedIds.has(first.data.id) || !receivedIds.has(second.data.id)) {
  throw new Error('test1 did not receive both message inserts through Realtime');
}

await test1.removeChannel(subscribed);
await test1.auth.signOut();
await test2.auth.signOut();

process.stdout.write(
  `${JSON.stringify({ chatId, receivedByTest1: received.length }, null, 2)}\n`,
);
