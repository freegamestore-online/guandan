import { ACE, BLACK_JOKER, type Card, isJoker, isWild, power, RED_JOKER } from './cards';
import { beats, type Combo, type ComboType, naturalRank } from './combos';

/**
 * Lists the plays a hand can make: one example for each type and strength,
 * using as few wild cards as possible. With `toBeat`, only plays that beat it.
 */
export function listMoves(hand: readonly Card[], level: number, toBeat: Combo | null): Combo[] {
  const wilds = hand.filter((c) => isWild(c, level));
  const by = new Map<number, Card[]>();
  for (const c of hand) {
    if (isWild(c, level)) continue;
    const g = by.get(c.rank);
    if (g) g.push(c);
    else by.set(c.rank, [c]);
  }
  const have = (rank: number): Card[] => by.get(rank) ?? [];
  const out: Combo[] = [];
  const want = (t: ComboType): boolean =>
    !toBeat || toBeat.type === t || t === 'bomb' || t === 'straightFlush' || t === 'jokerBomb';
  const add = (type: ComboType, cards: Card[], key: number, rank: number) => {
    const combo: Combo = { type, cards, key, rank };
    if (!toBeat || beats(combo, toBeat)) out.push(combo);
  };
  /** `size` cards of a rank, filled up with wild cards. */
  const setOf = (rank: number, size: number, spare = wilds): Card[] | null => {
    const g = have(rank).slice(0, size);
    const missing = size - g.length;
    if (missing === 0) return g;
    if (rank >= BLACK_JOKER || missing > spare.length) return null;
    if (g.length === 0 && rank !== level) return null;
    return [...g, ...spare.slice(0, missing)];
  };

  const ranks = [...new Set([...by.keys(), ...(wilds.length > 0 ? [level] : [])])].sort(
    (a, b) => power(a, level) - power(b, level),
  );
  const sizes: [ComboType, number][] = [
    ['single', 1],
    ['pair', 2],
    ['triple', 3],
  ];
  for (const r of ranks) {
    for (const [type, size] of sizes) {
      if (!want(type) || (size === 3 && r >= BLACK_JOKER)) continue;
      const g = setOf(r, size);
      if (g) add(type, g, power(r, level), r);
    }
    if (r < BLACK_JOKER) {
      for (let size = 4; size <= have(r).length + wilds.length; size++) {
        const g = setOf(r, size);
        if (g) add('bomb', g, power(r, level), r);
      }
    }
  }

  if (want('fullHouse')) {
    for (const t of ranks) {
      if (t >= BLACK_JOKER) continue;
      const triple = setOf(t, 3);
      if (!triple) continue;
      const spare = wilds.filter((w) => !triple.includes(w));
      for (const p of ranks) {
        if (p === t) continue;
        const pair = setOf(p, 2, spare);
        // A pair made only of wild cards would make the five cards a bomb.
        if (pair?.some((c) => !isWild(c, level))) {
          add('fullHouse', [...triple, ...pair], power(t, level), t);
        }
      }
    }
  }

  const run = (type: ComboType, length: number, each: number, suit: number | null) => {
    for (let top = length; top <= ACE; top++) {
      const cards: Card[] = [];
      let missing = 0;
      for (let p = top - length + 1; p <= top; p++) {
        const pool = have(naturalRank(p));
        const pick =
          suit === null ? pool.slice(0, each) : pool.filter((c) => c.suit === suit).slice(0, 1);
        cards.push(...pick);
        missing += each - pick.length;
      }
      if (missing > wilds.length || cards.length === 0) continue;
      let final = [...cards, ...wilds.slice(0, missing)];
      if (type === 'straight' && new Set(cards.map((c) => c.suit)).size <= 1) {
        // Five of one suit is a bomb, so swap one card for another suit.
        const swap = mixSuits(cards, have);
        if (!swap) continue;
        final = [...swap, ...wilds.slice(0, missing)];
      }
      add(type, final, top, naturalRank(top));
    }
  };
  if (want('straight')) run('straight', 5, 1, null);
  if (want('tube')) run('tube', 3, 2, null);
  if (want('plate')) run('plate', 2, 3, null);
  for (let suit = 0; suit < 4; suit++) run('straightFlush', 5, 1, suit);

  if (have(BLACK_JOKER).length === 2 && have(RED_JOKER).length === 2) {
    add('jokerBomb', hand.filter(isJoker), 0, BLACK_JOKER);
  }
  return out;
}

function mixSuits(cards: readonly Card[], have: (rank: number) => Card[]): Card[] | null {
  const suit = (cards[0] as Card).suit;
  for (let i = 0; i < cards.length; i++) {
    const other = have((cards[i] as Card).rank).find((c) => c.suit !== suit);
    if (other && cards.length > 1) return cards.map((c, j) => (j === i ? other : c));
  }
  return null;
}
