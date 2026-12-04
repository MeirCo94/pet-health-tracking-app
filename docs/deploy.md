# Deploying Watchdog

Three things deploy: the web app (EAS Hosting), the mobile app (EAS Build) and the database (Supabase migrations). All run from GitHub Actions, gated on lint, typecheck and tests. CI (`ci.yml`) runs on every PR and push to `main`.

## One-time setup

1. **Expo**: create an access token (expo.dev > Account settings > Access tokens) and add it as the `EXPO_TOKEN` repository secret. Run `cd apps/mobile && npx eas-cli init` once to link the project (this writes `extra.eas.projectId` to `app.json`; commit it).
2. **App env var**: add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as EAS environment variables for the `preview` and `production` environments (`eas env:create`). The anon key is public by design; never use the service role key.
3. **Stores**: `eas credentials` sets up iOS and Android signing. For `--auto-submit`, configure an App Store Connect API key and a Google Play service account (`eas submit` prompts for them first time). Bundle id and package are `com.meirco94.watchdog`.
4. **Supabase**: add `SUPABASE_ACCESS_TOKEN` (dashboard > Account > Access tokens) and `SUPABASE_DB_PASSWORD` as repository secrets.

## Releasing the web app

**Deploy web** runs on every push to `main` and publishes to production on EAS Hosting. Run it manually from the Actions tab for a preview URL (or tick **production**). It exports with `npx expo export --platform web` and deploys `apps/mobile/dist` with `eas deploy`.

Extra setup: add the `EXPO_PUBLIC_SUPABASE_ANON_KEY` repository secret. `EXPO_PUBLIC_*` values are baked into the bundle at export time, so the EAS environment variables do not apply to web. Then add the deployed web URL to Supabase > Authentication > URL Configuration (Site URL and redirect URLs). Check deep links (refreshing a nested route) work on the first deploy.

To try the build locally: `cd apps/mobile && npx expo export --platform web && npx serve dist`.

## Releasing the mobile app

Actions > **Deploy app** > Run workflow.

- `preview`: internal build (iOS ad hoc, Android APK) for testers.
- `production`: store build; build number auto-increments. Tick **submit** to send it to TestFlight / Play.

Builds run on EAS; the workflow only queues them (`--no-wait`), so follow progress at expo.dev.

Over-the-air JS updates are not set up (`expo-updates` is not installed). Add it with `npx expo install expo-updates` and `eas update:configure` when wanted; it needs a new native build.

## Releasing the database

Actions > **Deploy database** > Run workflow. It defaults to a **dry run** that lists pending migrations; untick it to apply. Run migrations before releasing an app version that depends on them. Never edit an applied migration; add a new one (see `supabase/README.md`).
