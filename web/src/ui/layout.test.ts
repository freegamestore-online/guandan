import { describe, expect, it } from 'vitest';
import { botAction } from '../game/bot';
import { act, handOf, type MatchState, newMatch } from '../game/match';
import { handColumns } from './columns';
import { type Box, cardAt, MIN_STRIP, tableLayout } from './layout';

const BAR = 41;
/** Every size the platform asks for, plus iPads and a desktop. */
const SCREENS = [
  [320, 568],
  [360, 800],
  [375, 667],
  [393, 852],
  [430, 932],
  [568, 320],
  [667, 375],
  [852, 393],
  [768, 1024],
  [1024, 768],
  [820, 1180],
  [1180, 820],
  [1366, 1024],
  [1440, 900],
] as const;

/** Real hands from played-out deals, from 27 cards down to none. */
function hands(): { hand: ReturnType<typeof handOf>; level: number }[] {
  const out = [{ hand: [] as ReturnType<typeof handOf>, level: 2 }];
  for (let seed = 1; seed <= 12; seed++) {
    let s: MatchState = newMatch(seed);
    while (s.phase === 'play') {
      if (s.played.length % 3 === 0) out.push({ hand: handOf(s, 0), level: s.level });
      const a = botAction(s);
      if (!a) break;
      s = act(s, a);
    }
  }
  return out;
}

const inside = (b: Box, w: number, h: number) =>
  b.x >= -0.01 && b.y >= -0.01 && b.x + b.w <= w + 0.01 && b.y + b.h <= h + 0.01;

const apart = (a: Box, b: Box) =>
  a.x + a.w <= b.x + 0.01 ||
  b.x + b.w <= a.x + 0.01 ||
  a.y + a.h <= b.y + 0.01 ||
  b.y + b.h <= a.y + 0.01;

describe('table layout', () => {
  const samples = hands();
  for (const [w, full] of SCREENS) {
    it(`fits ${w} by ${full}`, () => {
      const h = full - BAR;
      let narrow = Number.POSITIVE_INFINITY;
      let strip = Number.POSITIVE_INFINITY;
      for (const { hand, level } of samples) {
        for (const view of ['rank', 'sets'] as const) {
          const columns = handColumns(hand, level, view);
          expect(columns.flatMap((c) => c.cards)).toHaveLength(hand.length);
          const stacks = columns.map((c) => c.cards.length);
          const l = tableLayout(w, h, stacks);
          for (const b of [l.partner, l.left, l.right, l.me, l.actions, l.hand, l.felt]) {
            expect(inside(b, w, h)).toBe(true);
          }
          const parts = [l.partner, l.left, l.right, l.me];
          parts.forEach((a, i) => {
            for (const b of parts.slice(i + 1)) expect(apart(a, b)).toBe(true);
          });
          expect(l.ph + (w >= 520 ? 28 : 32)).toBeLessThanOrEqual(Math.max(l.left.h, l.me.h) + 0.01);
          // On narrow screens your own cards sit under a line of text, which they must not cover.
          if (w < 520) expect(l.ph + 32).toBeLessThanOrEqual(l.me.h + 0.01);
          expect(l.ph).toBeGreaterThanOrEqual(34);
          stacks.forEach((n, c) => {
            const at = l.columns[c];
            if (!at) throw new Error('column without a place');
            expect(inside({ ...at, w: l.cw, h: l.ch + (n - 1) * l.strip }, w, h)).toBe(true);
            // The middle of the part that shows belongs to that card, and not a neighbour.
            for (let i = 0; i < n; i++) {
              const y = at.y + (i + 0.5) * l.strip;
              expect(cardAt(l, stacks, at.x + l.cw * 0.4, y)).toEqual({ column: c, index: i });
            }
            const next = l.columns[c + 1];
            if (next && next.y === at.y) narrow = Math.min(narrow, next.x - at.x);
          });
          if (hand.length > 0) strip = Math.min(strip, l.strip);
        }
      }
      expect(strip).toBeGreaterThanOrEqual(MIN_STRIP);
      expect(narrow).toBeGreaterThanOrEqual(34);
      const full27 = samples.find((s) => s.hand.length === 27);
      if (!full27) throw new Error('no full hand');
      const l = tableLayout(w, h, handColumns(full27.hand, 2, 'rank').map((c) => c.cards.length));
      const f = (n: number) => n.toFixed(0);
      process.stdout.write(
        `${w}x${full} card ${f(l.cw)}x${f(l.ch)} strip ${f(l.strip)} minpitch ${f(narrow)} hand ${f(l.hand.h)} felt ${f(l.felt.h)} play ${f(l.pw)}x${f(l.ph)}\n`,
      );
    });
  }
});
