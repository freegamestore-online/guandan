import {
  ACE,
  type Card,
  cardById,
  isWild,
  nextRandom,
  power,
  RED_JOKER,
  shuffledDeck,
} from './cards';
import { type Combo, legalReadings } from './combos';

/**
 * The match as a pure state machine. Seats 0-3 run counterclockwise, and seats
 * 0 & 2 play against 1 & 3. Nothing here knows whether a seat is a person or a
 * computer, so remote players can be added by sending these same actions.
 */

export type Seat = 0 | 1 | 2 | 3;
export type Team = 0 | 1;
export const SEATS: readonly Seat[] = [0, 1, 2, 3];
export const teamOf = (s: Seat): Team => (s % 2) as Team;
export const partnerOf = (s: Seat): Seat => ((s + 2) % 4) as Seat;
export const nextSeat = (s: Seat): Seat => ((s + 1) % 4) as Seat;

/** Declarers who fail this many times at ace go back to level 2. */
export const ACE_TRIES = 3;

export interface Tribute {
  readonly from: Seat;
  readonly to: Seat;
  readonly card: number;
  /** Card handed back, once chosen. */
  readonly back?: number;
}

export type SeatPlay = { readonly kind: 'play'; readonly combo: Combo } | { readonly kind: 'pass' };

export interface HandResult {
  readonly order: readonly Seat[];
  readonly winner: Team;
  /** Levels earned by finishing order (3, 2 or 1). */
  readonly steps: number;
  readonly before: readonly [number, number];
  readonly after: readonly [number, number];
  /** Declarers at ace who did not win this hand's match point. */
  readonly aceMiss: Team | null;
  readonly droppedBack: boolean;
  readonly matchWon: boolean;
}

export interface MatchState {
  readonly phase: 'return' | 'play' | 'handOver' | 'matchOver';
  readonly seed: number;
  readonly handNo: number;
  readonly levels: readonly [number, number];
  readonly aceMisses: readonly [number, number];
  /** Team whose level is being played; null on the first hand. */
  readonly declarer: Team | null;
  readonly level: number;
  readonly hands: readonly (readonly number[])[];
  readonly turn: Seat;
  /** Play to beat, or null when `turn` leads. */
  readonly last: { readonly seat: Seat; readonly combo: Combo } | null;
  /** What each seat did most recently in this trick. */
  readonly table: readonly (SeatPlay | null)[];
  /** Seats in the order they went out. */
  readonly out: readonly Seat[];
  /** Ids already played this hand. */
  readonly played: readonly number[];
  readonly tributes: readonly Tribute[];
  /** The two red jokers were on the paying side, so nobody paid. */
  readonly tributeCancelled: boolean;
  readonly result: HandResult | null;
}

export function newMatch(seed: number): MatchState {
  const r = nextRandom(seed);
  return deal({
    seed: r.seed,
    handNo: 1,
    levels: [2, 2],
    aceMisses: [0, 0],
    declarer: null,
    order: null,
    firstLead: Math.floor(r.value * 4) as Seat,
  });
}

interface DealInput {
  seed: number;
  handNo: number;
  levels: readonly [number, number];
  aceMisses: readonly [number, number];
  declarer: Team | null;
  /** Finishing order of the previous hand. */
  order: readonly Seat[] | null;
  firstLead: Seat;
}

function deal(input: DealInput): MatchState {
  const { cards, seed } = shuffledDeck(input.seed);
  const hands = SEATS.map((s) => cards.filter((_, i) => i % 4 === s).map((c) => c.id));
  return startHand({ ...input, seed }, hands);
}

/** Exposed so tests can start a hand from chosen cards. */
export function startHand(input: DealInput, hands: readonly (readonly number[])[]): MatchState {
  const level = input.declarer === null ? 2 : input.levels[input.declarer];
  const base: MatchState = {
    phase: 'play',
    seed: input.seed,
    handNo: input.handNo,
    levels: input.levels,
    aceMisses: input.aceMisses,
    declarer: input.declarer,
    level,
    hands,
    turn: input.firstLead,
    last: null,
    table: [null, null, null, null],
    out: [],
    played: [],
    tributes: [],
    tributeCancelled: false,
    result: null,
  };
  return input.order ? payTribute(base, input.order) : base;
}

function payTribute(s: MatchState, order: readonly Seat[]): MatchState {
  const first = order[0] as Seat;
  const second = order[1] as Seat;
  const double = partnerOf(first) === second;
  const payers = double ? order.slice(2) : [order[3] as Seat];
  const redJokers = payers
    .flatMap((p) => s.hands[p] ?? [])
    .filter((id) => cardById(id).rank === RED_JOKER).length;
  if (redJokers === 2) return { ...s, turn: first, tributeCancelled: true };

  const offers = payers.map((from) => ({ from, card: tributeCard(s.hands[from] ?? [], s.level) }));
  // Higher card to the first out. On a tie, the payer who sits next after the first out.
  offers.sort(
    (a, b) =>
      power(cardById(b.card).rank, s.level) - power(cardById(a.card).rank, s.level) ||
      seatsAfter(first, a.from) - seatsAfter(first, b.from),
  );
  const tributes: Tribute[] = offers.map((o, i) => ({ ...o, to: i === 0 ? first : second }));
  let hands = s.hands;
  for (const t of tributes) hands = moveCard(hands, t.card, t.from, t.to);
  // Whoever paid the first out leads.
  return { ...s, phase: 'return', hands, tributes, turn: (tributes[0] as Tribute).from };
}

const seatsAfter = (a: Seat, b: Seat): number => (b - a + 4) % 4;

/** The highest card, never a wild card. */
export function tributeCard(hand: readonly number[], level: number): number {
  const cards = hand.map(cardById).filter((c) => !isWild(c, level));
  const best = cards.reduce((a, b) => (power(b.rank, level) > power(a.rank, level) ? b : a));
  return best.id;
}

function moveCard(
  hands: readonly (readonly number[])[],
  card: number,
  from: Seat,
  to: Seat,
): readonly (readonly number[])[] {
  return hands.map((h, i) =>
    i === from ? h.filter((id) => id !== card) : i === to ? [...h, card] : h,
  );
}

/** Ten or lower and not a level card. With none of those, the lowest card held. */
export function returnable(hand: readonly number[], level: number): number[] {
  const cards = hand.map(cardById);
  const low = cards.filter((c) => c.rank <= 10 && c.rank !== level);
  if (low.length > 0) return low.map((c) => c.id);
  const min = Math.min(...cards.map((c) => power(c.rank, level)));
  return cards.filter((c) => power(c.rank, level) === min).map((c) => c.id);
}

/** The next seat that still has to choose a card to give back, if any. */
export const returnDue = (s: MatchState): Seat | null =>
  s.phase === 'return' ? (s.tributes.find((t) => t.back === undefined)?.to ?? null) : null;

export type Action =
  | { readonly type: 'return'; readonly seat: Seat; readonly card: number }
  | { readonly type: 'play'; readonly seat: Seat; readonly combo: Combo }
  | { readonly type: 'pass'; readonly seat: Seat }
  | { readonly type: 'nextHand' };

/** Applies one action. An action that breaks a rule throws and changes nothing. */
export function act(s: MatchState, a: Action): MatchState {
  switch (a.type) {
    case 'return':
      return giveBack(s, a.seat, a.card);
    case 'play':
      return play(s, a.seat, a.combo);
    case 'pass':
      return pass(s, a.seat);
    case 'nextHand':
      return nextHand(s);
  }
}

function giveBack(s: MatchState, seat: Seat, card: number): MatchState {
  const t = s.tributes.find((x) => x.to === seat && x.back === undefined);
  if (s.phase !== 'return' || !t) throw new Error('No card to give back');
  if (!returnable(s.hands[seat] ?? [], s.level).includes(card)) throw new Error('Card not allowed');
  const tributes = s.tributes.map((x) => (x === t ? { ...x, back: card } : x));
  const done = tributes.every((x) => x.back !== undefined);
  return {
    ...s,
    tributes,
    // The cards change hands together, so nobody sees one early.
    hands: done
      ? tributes.reduce((h, x) => moveCard(h, x.back as number, x.to, x.from), s.hands)
      : s.hands,
    phase: done ? 'play' : 'return',
  };
}

function play(s: MatchState, seat: Seat, combo: Combo): MatchState {
  if (s.phase !== 'play' || s.turn !== seat) throw new Error('Not your turn');
  const hand = s.hands[seat] ?? [];
  const ids = combo.cards.map((c) => c.id);
  if (new Set(ids).size !== ids.length || !ids.every((id) => hand.includes(id))) {
    throw new Error('Cards not in hand');
  }
  const cards = ids.map(cardById);
  const legal = legalReadings(cards, s.level, s.last?.combo ?? null).find(
    (c) => c.type === combo.type,
  );
  if (!legal) throw new Error('Not a legal play');

  const left = hand.filter((id) => !ids.includes(id));
  const hands = s.hands.map((h, i) => (i === seat ? left : h));
  const out = left.length === 0 ? [...s.out, seat] : s.out;
  // Leading clears the previous trick from the table.
  const table = s.table.map((t, i): SeatPlay | null =>
    i === seat ? { kind: 'play', combo: legal } : s.last ? t : null,
  );
  const next: MatchState = {
    ...s,
    hands,
    out,
    table,
    played: [...s.played, ...ids],
    last: { seat, combo: legal },
  };
  const sideOut = SEATS.some((x) => out.includes(x) && out.includes(partnerOf(x)));
  return sideOut ? finishHand(next) : advance(next, seat);
}

function pass(s: MatchState, seat: Seat): MatchState {
  if (s.phase !== 'play' || s.turn !== seat) throw new Error('Not your turn');
  if (!s.last) throw new Error('The leader has to play');
  const table = s.table.map((t, i): SeatPlay | null => (i === seat ? { kind: 'pass' } : t));
  return advance({ ...s, table }, seat);
}

/** Moves to the next seat with cards. Back at the last player, the trick is over. */
function advance(s: MatchState, from: Seat): MatchState {
  const last = s.last as NonNullable<MatchState['last']>;
  let seat = from;
  for (;;) {
    seat = nextSeat(seat);
    if (seat === last.seat) {
      // A leader who has gone out hands the lead to their partner.
      const leader = s.out.includes(seat) ? partnerOf(seat) : seat;
      return { ...s, turn: leader, last: null };
    }
    if (!s.out.includes(seat)) return { ...s, turn: seat };
  }
}

function finishHand(s: MatchState): MatchState {
  const order = [...s.out, ...SEATS.filter((x) => !s.out.includes(x))];
  const result = score(s, order);
  return { ...s, result, last: null, phase: result.matchWon ? 'matchOver' : 'handOver' };
}

export function score(
  s: Pick<MatchState, 'levels' | 'aceMisses' | 'declarer'>,
  order: readonly Seat[],
): HandResult {
  const first = order[0] as Seat;
  const winner = teamOf(first);
  const partnerPlace = order.indexOf(partnerOf(first)) + 1;
  const steps = 5 - partnerPlace; // 2nd: 3, 3rd: 2, last: 1
  const before = s.levels;
  const after: [number, number] = [before[0], before[1]];
  const atAce = s.declarer !== null && before[s.declarer] === ACE;
  const matchWon = atAce && winner === s.declarer && partnerPlace < 4;
  const aceMiss = atAce && !matchWon ? s.declarer : null;
  if (!matchWon) after[winner] = Math.min(ACE, after[winner] + steps);
  const droppedBack = aceMiss !== null && s.aceMisses[aceMiss] + 1 >= ACE_TRIES;
  if (droppedBack) after[aceMiss] = 2;
  return { order, winner, steps, before, after, aceMiss, droppedBack, matchWon };
}

function nextHand(s: MatchState): MatchState {
  const r = s.result;
  if (s.phase !== 'handOver' || !r) throw new Error('The hand is not over');
  const misses: [number, number] = [s.aceMisses[0], s.aceMisses[1]];
  if (r.aceMiss !== null) misses[r.aceMiss] = r.droppedBack ? 0 : misses[r.aceMiss] + 1;
  return deal({
    seed: s.seed,
    handNo: s.handNo + 1,
    levels: r.after,
    aceMisses: misses,
    declarer: r.winner,
    order: r.order,
    firstLead: r.order[0] as Seat,
  });
}

export const handOf = (s: MatchState, seat: Seat): Card[] => (s.hands[seat] ?? []).map(cardById);
