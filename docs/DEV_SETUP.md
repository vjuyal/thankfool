# Developer setup

## 1. Install and configure the app

1. Install Node.js LTS and Expo Go on the iPhone.
2. Run `npm install` in the repository root.
3. Copy `.env.example` to `.env`.
4. In the Supabase dashboard, open **Project Settings → API Keys**. Copy the project URL and the publishable key into `.env`. Never use the service-role/secret key in the app.
5. In the Supabase SQL editor, run `supabase/migrations/202612100001_nearby_location.sql` once. It adds the private PostGIS location column and the authenticated `nearby_posts` RPC without returning coordinates.
6. In a separate SQL editor query, run `supabase/seed.sql`. It upserts eight development posts around San Jose; four are inside 3 km of downtown and four are outside it.
7. Run `supabase/migrations/202612110001_chat.sql` once. It adds member-only chats and messages, the chat RPCs, and Realtime publication for message inserts.
8. Run `supabase/migrations/202612110002_pickup.sql` once. It adds reservation and pickup state, giver-only mutation functions, and read-safe status RPCs for chat and Give Detail.
9. Run `supabase/migrations/202612130001_posting.sql` once. It adds the post-photo bucket and owner-only write policies, preserves up to three photo URLs, and verifies only the named development test fixtures.
10. Run `supabase/migrations/202612130002_post_photo_read.sql` once. It grants signed-in clients read access to the safe photo URL array used by Give Detail.
11. Run `supabase/migrations/202612140001_water_points.sql` once. It adds owner-managed venue water points, authenticated read access, the nearby water RPC, and three development fixtures near downtown San Jose.

## 2. Create the development login

Hosted Supabase phone login requires an SMS provider. Until a Twilio account is connected later, use the development-only email login:

- `test1@thankfool.test` — Aakash
- `test2@thankfool.test` — Maya
- `test3@thankfool.test` — Ravi
- Shared password: `thankfool123`

Create these as confirmed email users through the Supabase admin API or dashboard. Set `age_confirmed` to `true`. They are development-only and must not be reused for production access.

1. Open **Authentication → Users** in the Supabase dashboard.
2. Choose **Add user**.
3. Enter a development email and a strong development password.
4. Tick **Auto Confirm User**, then create the user.
5. Set `EXPO_PUBLIC_DEV_LOGIN=true` only in the local `.env` file. The Welcome screen will show **Dev login**.

Set `EXPO_PUBLIC_DEV_LOGIN=false` for every TestFlight, preview, and release build. With any value other than the exact string `true`, the link is hidden and direct navigation to the route returns to Welcome.

When `EXPO_PUBLIC_DEV_LOGIN=true` in a development build, `/dev-login` shows a three-account switcher. Set `EXPO_PUBLIC_DEV_TEST_PASSWORD=thankfool123` only in the local, gitignored `.env`; production builds must omit it.

Nearby also shows a development-only location panel. Choose **Downtown San Jose**, **5 km north**, enter a custom latitude/longitude, or choose **Use device** to clear the override. The override is held in memory only and is ignored outside development builds.

After creating the three accounts, run `supabase/seed.sql` again. It adds the matching `public.users` rows and a photo-less food give from test2 near downtown San Jose.

## 3. Configure phone login later

1. In Supabase, open **Authentication → Sign In / Providers → Phone**.
2. Enable phone sign-in and phone sign-ups.
3. Under **Test Phone Numbers and OTPs**, enter comma-separated `number=code` pairs. The number has its country code but no `+` or spaces. Example: `14155552671=123456`.
4. Set **Test OTPs Valid Until** to a future development-only expiry and save.
5. In the app enter the same number as `4155552671`; the app normalizes it to `+14155552671`. Enter `123456` on the code screen.

[Supabase Auth skips sending SMS for configured test numbers](https://supabase.com/docs/guides/auth/testing-auth-flows), but hosted Phone Auth still requires an SMS provider to be connected. Connect Twilio later; do not invent or commit credentials. No SMS provider key belongs in this repository.

Remove all fixed test numbers before production. Anyone who knows a configured number and code can sign in as that user.

## 4. Run on iPhone

1. Run `npx expo start`.
2. Keep the Mac and iPhone on the same network, then scan the QR code with the iPhone Camera and open it in Expo Go.
3. If LAN discovery is blocked, run `npx expo start --tunnel`.

The Supabase session is persisted in iOS Keychain through `expo-secure-store`, so closing and reopening the app keeps the user signed in. A development-only sign-out button is on **Me**.

## Checks

```sh
npm run lint
npm run typecheck
```
