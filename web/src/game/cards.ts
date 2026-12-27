/** Cards and ranking. Pure data, no UI and no knowledge of who sits where. */

export type Suit = 0 | 1 | 2 | 3 | 4; // spades, hearts, clubs, diamonds, joker

export const HEARTS: Suit = 1;
export const JOKER_SUIT: Suit = 4;
export const ACE = 14;
export const BLACK_JOKER = 16;
export const RED_JOKER = 17;
/** Strength of a card of the current level: above the ace, below the jokers. */
export const LEVEL_POWER = 15;

export interface Card {
  /** 0-107, unique across the two decks. */
  readonly id: number;
  /** 2-14 (ace = 14), 16 black joker, 17 red joker. */
  readonly rank: number;
  readonly suit: Suit;
}

function makeCard(id: number): Card {
  const n = id % 54;
  if (n === 52) return { id, rank: BLACK_JOKER, suit: JOKER_SUIT };
  if (n === 53) return { id, rank: RED_JOKER, suit: JOKER_SUIT };
  return { id, rank: (n % 13) + 2, suit: Math.floor(n / 13) as Suit };
}

/** Both decks, indexed by card id. */
export const DECK: readonly Card[] = Array.from({ length: 108 }, (_, id) => makeCard(id));

export function cardById(id: number): Card {
  const card = DECK[id];
  if (!card) throw new Error(`No card ${id}`);
  return card;
}

export const isJoker = (c: Card): boolean => c.rank >= BLACK_JOKER;

/** The two hearts of the current level stand in for any card except a joker. */
export const isWild = (c: Card, level: number): boolean => c.rank === level && c.suit === HEARTS;

/** Rank strength outside sequences: 2..A, then the level card, then the jokers. */
export const power = (rank: number, level: number): number =>
  rank === level ? LEVEL_POWER : rank;

const FACE: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A', 1: 'A' };
export const rankLabel = (rank: number): string => FACE[rank] ?? String(rank);

/** Strongest first; same rank stays together, wild cards ahead of their rank. */
export function sortCards(cards: readonly Card[], level: number): Card[] {
  return [...cards].sort(
    (a, b) =>
      power(b.rank, level) - power(a.rank, level) ||
      Number(isWild(b, level)) - Number(isWild(a, level)) ||
      a.suit - b.suit ||
      a.id - b.id,
  );
}

/** Small seeded generator (mulberry32), so any deal can be replayed in a test. */
export function nextRandom(seed: number): { value: number; seed: number } {
  const s = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, seed: s };
}

export function shuffledDeck(seed: number): { cards: Card[]; seed: number } {
  const cards = [...DECK];
  let s = seed;
  for (let i = cards.length - 1; i > 0; i--) {
    const r = nextRandom(s);
    s = r.seed;
    const j = Math.floor(r.value * (i + 1));
    const a = cards[i] as Card;
    cards[i] = cards[j] as Card;
    cards[j] = a;
  }
  return { cards, seed: s };
}
