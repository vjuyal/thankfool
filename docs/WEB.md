# Static web export

Use Node 24.x. Run `npm ci` at the repository root. In the local gitignored `.env`, set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the project's public Supabase values. Production web sign-in uses Google and email magic links. The account switcher and password sign-in are development-only.

Build with `npx expo export --platform web`. Serve `dist` at the site root over HTTPS or localhost for browser location access. Rebuild after changing public environment variables. The map loads Leaflet on demand and uses the public OpenStreetMap tile service. Keep attribution visible and follow the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/).

## Vercel

- Set the project root to the repository root and the framework preset to Other.
- Select Node.js 24.x. Override the install command with `npm ci`, build command with `npx expo export --platform web` and output directory with `dist`.
- Add the two web build values above to the intended environment. Omit the dev login flag and test password. Only use the publishable Supabase key in the client.
- Include `public/` and `vercel.json` in the source. Clean URLs serve the two HTML policy pages. Dynamic IDs are rewritten to the Expo Router HTML templates.
- Add `thankfool.com` in Settings → Domains. At your DNS provider set type A, name @, value equal to the IPv4 address assigned to this domain in that panel. Use automatic TTL. [Vercel domain settings](https://vercel.com/docs/domains/troubleshooting)

## Supabase

In Authentication → URL Configuration, allow the app’s sign-in return paths. For local Expo development, include `http://localhost:8081` and `http://localhost:8081/sign-in**`. Keep the existing mobile redirects and `https://thankfool.com`. Allow `https://www.thankfool.com` exactly, without a trailing slash. Web magic links return directly to that origin.

Both the Magic Link and Confirm Signup templates need `{{ .ConfirmationURL }}` for web and `{{ .Token }}` for native code entry. See `supabase/templates/email-code.html`. Open the link in the same browser profile that requested it and reload the destination to check session persistence.

After you deploy, check `https://thankfool.com/privacy` and `https://thankfool.com/terms` in a private tab. Both must return 200 with their own headings even with JavaScript off. Refresh a real detail URL and check that Me → Sign in opens both Google and email sign-in.
