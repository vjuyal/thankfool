# Developer setup

## 1. Install and configure the app

1. Install Node.js LTS and Expo Go on the iPhone.
2. Run `npm install` in the repository root.
3. Copy `.env.example` to `.env`.
4. In the Supabase dashboard, open **Project Settings → API Keys**. Copy the project URL and the publishable key into `.env`. Never use the service-role/secret key in the app.
5. Apply `supabase/migrations/202612070001_slice_1.sql` only when creating a brand-new Supabase project. It is already applied to the current hosted project. Do not re-run it, and do not run `supabase/seed.sql`; Nearby uses the in-app sample adapter in this slice.

## 2. Create the development login

Hosted Supabase phone login requires an SMS provider. Until a Twilio account is connected later, use the development-only email login:

1. Open **Authentication → Users** in the Supabase dashboard.
2. Choose **Add user**.
3. Enter a development email and a strong development password.
4. Tick **Auto Confirm User**, then create the user.
5. Set `EXPO_PUBLIC_DEV_LOGIN=true` only in the local `.env` file. The Welcome screen will show **Dev login**.

Set `EXPO_PUBLIC_DEV_LOGIN=false` for every TestFlight, preview, and release build. With any value other than the exact string `true`, the link is hidden and direct navigation to the route returns to Welcome.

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
