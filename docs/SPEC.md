# Slice 1 spec

Slice 1 includes the Expo Router iOS project, locked theme and reusable UI, Supabase phone-code authentication, secure session persistence, initial PostGIS schema/RLS/seed, and sample-data Nearby list/map/states with the five-slot bottom bar.

It intentionally excludes selfie checking, real posting, chat, push notifications, report/block, reviews, exact-location storage, and the real nearby server function.

## Deterministic Nearby state routes

After signing in, open these routes through Expo Router to inspect the specified states:

- `/search?state=empty`
- `/search?state=loading`
- `/search?state=offline`
- `/search?state=error`
- `/search?state=location-off`
