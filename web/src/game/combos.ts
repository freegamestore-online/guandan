import { ACE, BLACK_JOKER, type Card, isJoker, isWild, LEVEL_POWER, power } from './cards';

export type ComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'fullHouse'
  | 'straight'
  | 'tube' // three consecutive pairs
  | 'plate' // two consecutive triples
  | 'bomb' // four to ten of a rank
  | 'straightFlush'
  | 'jokerBomb';

export interface Combo {
  readonly type: ComboType;
  readonly cards: readonly Card[];
  /** Strength within the type. Sequences use the natural top rank, the rest the level order. */
  readonly key: number;
  /** Natural rank the play is named after (the triple of a full house, the top of a run). */
  readonly rank: number;
}

const TIER: Partial<Record<ComboType, number>> = { straightFlush: 5.5, jokerBomb: 100 };

/** 0 for ordinary plays. Bombs rank by size, with a straight flush between five and six cards. */
export const bombTier = (c: Combo): number =>
  c.type === 'bomb' ? c.cards.length : (TIER[c.type] ?? 0);

export const isBomb = (c: Combo): boolean => bombTier(c) > 0;

export function beats(a: Combo, b: Combo): boolean {
  const ta = bombTier(a);
  const tb = bombTier(b);
  if (ta !== tb) return ta > tb;
  return a.type === b.type && a.key > b.key;
}

/** Ace is 1 at the bottom of a run and 14 at the top. */
export const naturalRank = (position: number): number => (position === 1 ? ACE : position);

/**
 * Every way the given cards can be read as one legal play, strongest reading
 * first within each type. Wild cards fill whatever is missing. An empty list
 * means the cards are not a legal play.
 */
export function readings(cards: readonly Card[], level: number): Combo[] {
  const n = cards.length;
  if (n === 0 || n > 10) return [];
  const naturals = cards.filter((c) => !isWild(c, level));
  const wilds = n - naturals.length;
  const jokers = naturals.filter(isJoker).length;
  const counts = new Map<number, number>();
  for (const c of naturals) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  const ranks = [...counts.keys()];
  const out: Combo[] = [];
  const add = (type: ComboType, key: number, rank: number) => out.push({ type, cards, key, rank });

  // Sets of one rank.
  if (ranks.length <= 1) {
    const rank = ranks[0] ?? level;
    const key = power(rank, level);
    if (jokers > 0) {
      if (wilds === 0 && n === 1) add('single', key, rank);
      if (wilds === 0 && n === 2) add('pair', key, rank);
    } else {
      const type = n === 1 ? 'single' : n === 2 ? 'pair' : n === 3 ? 'triple' : 'bomb';
      add(type, key, rank);
    }
  }
  if (n === 4 && jokers === 4) add('jokerBomb', 0, BLACK_JOKER);

  if (n === 5) {
    // Full house: the pair may be a pair of matching jokers, the triple may not hold any.
    if (ranks.length <= 2) {
      const triples = ranks.length === 2 ? ranks : [];
      for (const t of triples) {
        const p = ranks.find((r) => r !== t) as number;
        const ct = counts.get(t) ?? 0;
        const cp = counts.get(p) ?? 0;
        if (t >= BLACK_JOKER || ct > 3 || cp > 2) continue;
        if (p >= BLACK_JOKER && cp < 2) continue;
        add('fullHouse', power(t, level), t);
      }
    }
    if (jokers === 0 && ranks.length === naturals.length) {
      const flush = new Set(naturals.map((c) => c.suit)).size <= 1;
      for (let top = 14; top >= 5; top--) {
        if (naturals.every((c) => fits(c.rank, top - 4, top))) {
          add(flush ? 'straightFlush' : 'straight', top, naturalRank(top));
        }
      }
    }
  }

  if (n === 6 && jokers === 0) {
    const run = (type: ComboType, length: number, each: number) => {
      for (let top = 14; top >= length; top--) {
        if (ranks.every((r) => fits(r, top - length + 1, top) && (counts.get(r) ?? 0) <= each)) {
          add(type, top, naturalRank(top));
        }
      }
    };
    run('tube', 3, 2);
    run('plate', 2, 3);
  }
  return out.sort((a, b) => b.key - a.key);
}

const fits = (rank: number, low: number, high: number): boolean =>
  (rank >= low && rank <= high) || (rank === ACE && low === 1);

/**
 * The readings a player may choose between: those that beat the current play
 * (all of them when leading), keeping only the strongest of each type.
 */
export function legalReadings(
  cards: readonly Card[],
  level: number,
  toBeat: Combo | null,
): Combo[] {
  const seen = new Set<ComboType>();
  return readings(cards, level).filter((c) => {
    if (toBeat && !beats(c, toBeat)) return false;
    if (seen.has(c.type)) return false;
    seen.add(c.type);
    return true;
  });
}

/**
 * The cards of a play in the order it is read, with each wild card in the place
 * it stands for.
 */
export function displayOrder(combo: Combo, level: number): Card[] {
  const wilds = combo.cards.filter((c) => isWild(c, level));
  const rest = combo.cards.filter((c) => !isWild(c, level));
  const take = (rank: number): Card | undefined => {
    const i = rest.findIndex((c) => c.rank === rank);
    return i >= 0 ? rest.splice(i, 1)[0] : undefined;
  };
  const out: Card[] = [];
  const place = (rank: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const c = take(rank) ?? wilds.pop();
      if (c) out.push(c);
    }
  };
  const run = (length: number, each: number) => {
    for (let p = combo.key - length + 1; p <= combo.key; p++) place(naturalRank(p), each);
  };
  if (combo.type === 'straight' || combo.type === 'straightFlush') run(5, 1);
  else if (combo.type === 'tube') run(3, 2);
  else if (combo.type === 'plate') run(2, 3);
  else if (combo.type === 'fullHouse') place(combo.rank, 3);
  return [...out, ...rest, ...wilds];
}

export { LEVEL_POWER };
