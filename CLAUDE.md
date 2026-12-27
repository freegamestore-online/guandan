# Guandan 掼蛋

Four-player partnership card game: one person, a computer partner opposite and two computer opponents.

Platform guide: https://raw.githubusercontent.com/freegamestore-online/platform/main/sites/freegamestore/SKILLS.md

## Where things are

- `web/src/game/`: the game as pure functions, with no screen code. `match.ts` is the state machine and `act(state, action)` is the only way to change it. It does not know which seats are people, so online seats can send the same actions.
- `web/src/game/combos.ts`: what counts as a play and what beats what. `moves.ts` lists plays, `plan.ts` sorts a hand into sets, `bot.ts` is the computer player.
- `web/src/ui/layout.ts`: every position on the table, from width and height. `layout.test.ts` checks it at each screen size.
- `web/src/App.tsx`: runs the computer seats and saves to localStorage.

## Choices where Guandan is played in different ways

- Steps up are 3, 2 or 1 levels.
- Three misses at ace send a side back to 2.
- A card given back after tribute is 10 or lower and not a level card.
- A straight flush ranks between five and six of a kind.

## Styling

- Tailwind 4 on tokens. `web/src/index.css` holds the tokens, `@source`, `@theme inline` and base rules.
- No inline `style={{}}` unless the value is worked out at runtime, with a `Dynamic` comment above it. `pnpm build` checks this.
- `web/scripts/icons.mjs` draws the app icons before each build.

## Commands

`pnpm install`, then `pnpm dev`, `pnpm test`, `pnpm build`. Pushing to `main` puts the game live.
