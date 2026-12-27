import { type Card, DECK, type Suit } from './cards';

const SUITS: Record<string, Suit> = { S: 0, H: 1, C: 2, D: 3 };
const RANKS: Record<string, number> = { T: 10, J: 11, Q: 12, K: 13, A: 14 };

/** "5H 5H TS bj rj" to distinct cards from the double deck. */
export function cards(text: string): Card[] {
  const used = new Set<number>();
  return text
    .trim()
    .split(/\s+/)
    .map((t) => {
      const joker = t === 'bj' ? 16 : t === 'rj' ? 17 : 0;
      const rank = joker || RANKS[t[0] ?? ''] || Number(t[0]);
      const suit = joker ? 4 : SUITS[t[1] ?? ''];
      const c = DECK.find((x) => x.rank === rank && x.suit === suit && !used.has(x.id));
      if (!c) throw new Error(`No card for ${t}`);
      used.add(c.id);
      return c;
    });
}
