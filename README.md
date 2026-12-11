# Watchdog

Help a dog owner see whether their dog is meeting the health goals that matter, whether those are self-set activity goals or targets prescribed by a veterinarian. Works without a wearable, and integrates with existing devices and ecosystems where a real API exists.

One codebase for iOS and Android, built with Expo (React Native) and TypeScript.

## Layout

```
apps/mobile/      Expo app (Expo Router; routes in src/app/)
packages/shared/  Shared types and goal logic, with tests
supabase/         Migrations and RLS policies (see supabase/README.md)
docs/             Decisions and notes
```

The master plan lives in the Watchdog project, not in this repo.

## Design system

![Watchdog design system: light and dark themes](docs/design-system/preview.png)

A yellow and deep-purple palette, set in Inter. The tokens live in `apps/mobile/src/lib/theme.ts` and are read through `useTheme()`, which follows the device's light or dark setting. The full system, with every component and its usage notes, is the [Watchdog Design System](https://claude.ai/artifact/83aKQSyLhpxgdqpaVHXTfL).

- **Color:** the light theme is a yellow screen with white cards. The dark theme is a purple screen with lighter purple cards and a soft outline. Text and controls aim for 4.5:1 contrast or better.
- **Type:** Inter 400, 600 and 700, in six styles: header, hero, body, button, label and small. The app loads it through `@expo-google-fonts/inter`.
- **Space and shape:** a 4, 8, 12, 16, 24 and 32 spacing scale, 6px control radius, 12px card radius and 2px control borders.
- **Components:** Button, TextField, ChoiceGroup, ProgressBar, AmountStepper and Card, in `apps/mobile/src/components/`.

## Setup

Requirements: Node 22 or newer, npm 10 or newer.

```bash
npm ci                        # installs all workspaces
npm run lint                  # ESLint across workspaces
npm run typecheck             # TypeScript across workspaces
npm test                      # unit tests (packages/shared)
cd apps/mobile && npm start   # Expo dev server
```

Use `npx expo install <package>` to add Expo-related packages so versions match the SDK. Native code requires a development build (`eas build --profile development`), because Expo Go only includes its bundled modules.

## Sign-in

The app uses email and password sign-in. While developing, turn off email confirmation in the Supabase dashboard so new accounts can sign in straight away: Authentication > Sign In / Providers > Email > Confirm email (menu names may differ slightly). Turn it back on before launch. Without it, sign-up shows "Check your email to confirm your account" and the account cannot sign in until the link is clicked. Supabase's built-in email sender is also heavily rate limited. Sign in with Apple and Google come later.

## Health data

This app tracks activity against goals. It is not a medical device and does not diagnose. Health data is sensitive: never commit real dog or owner records, and use seed fixtures for tests.
