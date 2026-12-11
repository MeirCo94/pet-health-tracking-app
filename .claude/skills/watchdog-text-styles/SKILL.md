---
name: watchdog-text-styles
description: Keep text in the Watchdog app to a small, fixed set of styles. Use when adding or changing any screen, card, list row, form section or other grouped block that shows text, or when auditing the app for stray font sizes and weights.
---

# Watchdog text styles

A group of text (a card, a list row, a form section, an empty-state box) uses at most **three** text styles. Everything is drawn from the design system's type tokens, never from ad hoc sizes.

## The three roles

| Role | Style | Use for | Examples |
| --- | --- | --- | --- |
| Header | 16 / 600 (`button`) | The name of the thing | "Walks", a pet's name, "No pets yet" |
| Units | 16 / 400 (`body`) | The values and sentences the person reads | "42 of 60 minutes", "Goal met", detail values, empty-state copy |
| Label | 14 / 600 (`label`) | What a value is, its status, and text links | "Daily goal", "Paused", "Logged 5 min", "Update Log", "Edit goal" |

Rules:

- **Color carries meaning, style does not.** `text` for primary content, `muted` for secondary, `primary` for links, `info` for success, `error` for problems. Changing color never means changing size or weight.
- **Links and the label share a style.** A text link inside a group is the label style in `primary` (or `muted` for quiet ones). Use `GhostButton` from `ui.tsx` for them rather than styling text by hand. Do not make links larger or bolder than the label next to them.
- **A status that states a result is units.** "Goal met" reads like a value, so it is units in `info`. A status that describes state ("Paused") is a label.
- **Page-level text sits outside the groups.** Screen titles are `header` (28 / 700) and the large amount in the stepper is `hero` (36 / 400). These are not part of a card's three.
- **Buttons, inputs and choice pills have their own styles** (`button`, `body`, `label`) set in `apps/mobile/src/components/ui.tsx`. Use those components instead of styling text by hand.
- Form fields keep their own hint and error text (14 / 400, the `small` style) inside `ui.tsx`. The pet avatar's initial scales with the avatar size. These are the only exceptions.
- No other sizes or weights. The app only has 14, 16, 28 and 36.

## How to apply

1. Find the group and list the text it shows. Give each piece a role from the table.
2. Use the shared styles from `apps/mobile/src/lib/typography.ts`: `textHeader`, `textUnits` and `textLabel`, set with the color at the call site, e.g. `style={[textUnits, { color: theme.text }]}`. Use `Text` from `src/components/Text.tsx` (it maps weight to the Inter family).
3. If a piece fits no role, change the content or merge it with a neighbour. Do not add a fourth style.
4. Keep tap targets at least 44 pt. When a link shrinks to the label style, keep its `minHeight` or padding.

## Audit the whole app

```bash
# Any size or weight outside the allowed set
grep -rn "fontSize" apps/mobile/src --include=*.tsx | grep -v -E "fontSize: (14|16|28|36)\b"
grep -rn "fontSize: 14" apps/mobile/src --include=*.tsx   # should only be in ui.tsx, sign-in.tsx and typography.ts
grep -rn "fontWeight" apps/mobile/src --include=*.tsx | grep -v -E "'(400|600|700)'"

# Inline text styles that should use a named role instead
grep -rn "style={{ color: theme\.[a-zA-Z]*, fontSize" apps/mobile/src --include=*.tsx
```

For each screen, check every card or section against the table, fix mismatches, then run `npm run typecheck` and `npm run lint`.

## Keep the design system in step

The Watchdog Design System artifact is the reference: https://claude.ai/artifact/83aKQSyLhpxgdqpaVHXTfL. If a change here alters a component's text, update that component's `README.md` and `preview.html` in the artifact, and the type styles in `tokens.json` if a style changes. The artifact is public, so republishing needs `shared_live: "public"` and `artifact_title: "Watchdog Design System"`.
