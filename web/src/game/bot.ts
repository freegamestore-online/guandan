import { type Card, cardById, power } from './cards';
import { bombTier, type Combo, isBomb, readings } from './combos';
import {
  type Action,
  handOf,
  type MatchState,
  partnerOf,
  returnable,
  returnDue,
  type Seat,
  SEATS,
  teamOf,
} from './match';
import { listMoves } from './moves';
import { planHand } from './plan';

/**
 * Computer player. It looks only at what a person in that seat could see: its
 * own hand, the table, and how many cards the others hold once that is public.
 */
export interface View {
  readonly seat: Seat;
  readonly level: number;
  readonly hand: readonly Card[];
  readonly last: MatchState['last'];
  /** Cards left per seat; above ten nobody has to say, so it reads as 27. */
  readonly counts: readonly number[];
  readonly out: readonly Seat[];
}

export const viewFrom = (s: MatchState, seat: Seat): View => ({
  seat,
  level: s.level,
  hand: handOf(s, seat),
  last: s.last,
  counts: s.hands.map((h) => (h.length <= 10 ? h.length : 27)),
  out: s.out,
});

const strength = (c: Combo, level: number): number =>
  c.type === 'straight' || c.type === 'tube' || c.type === 'plate' ? c.key : power(c.rank, level);

/** Plays worth considering, best first. An empty list means the seat can only pass. */
export function rankMoves(v: View): { move: Combo; score: number }[] {
  const toBeat = v.last?.combo ?? null;
  const moves = listMoves(v.hand, v.level, toBeat);
  if (moves.length === 0) return [];
  const opponents = SEATS.filter((s) => teamOf(s) !== teamOf(v.seat) && !v.out.includes(s));
  const foe = Math.min(...opponents.map((s) => v.counts[s] ?? 27));
  const partner = partnerOf(v.seat);
  const mate = v.out.includes(partner) ? 0 : (v.counts[partner] ?? 27);
  const leading = toBeat === null;
  const fromPartner = v.last !== null && v.last.seat === partner;
  const now = planHand(v.hand, v.level, 3, 3).cost;

  // How much it is worth to stop the current play.
  let need = 0;
  if (!leading) {
    need = foe <= 2 ? 1.7 : foe <= 5 ? 1.0 : foe <= 10 ? 0.55 : 0.3;
    if (fromPartner) need = -0.35;
  }

  const scored = moves.map((move) => {
    const rest = v.hand.filter((c) => !move.cards.includes(c));
    if (rest.length === 0) return { move, score: 100 };
    return { move, score: 0, rest };
  });
  const quick = scored
    .filter((m): m is { move: Combo; score: number; rest: Card[] } => 'rest' in m)
    .map((m) => ({ ...m, est: planHand(m.rest, v.level, 1, 2).cost }))
    .sort((a, b) => a.est - b.est)
    .slice(0, 16);

  const out = scored.filter((m) => m.score === 100).map(({ move, score }) => ({ move, score }));
  for (const { move, rest } of quick) {
    const after = planHand(rest, v.level, 3, 3).cost;
    const size = move.cards.length;
    const p = strength(move, v.level);
    // With one set left afterwards, winning this trick wins the race: lead with strength.
    const lastSet = !isBomb(move) && readings(rest, v.level).length > 0;
    let score = lastSet ? now - 1 + 0.04 * p : now - after - 0.012 * p;
    if (leading) {
      score += 0.02 * size;
      // Do not lead what a player about to go out can finish on.
      if (foe <= 5 && size === foe && !isBomb(move)) score -= p >= 14 ? 0.2 : 0.9;
      if (foe === 1 && move.type === 'single') score -= p >= 16 ? 0 : 0.8;
      // Feed a partner who is close to going out.
      if (mate > 0 && mate <= 2 && foe > 2 && size === mate && p <= 8) score += 0.7;
    } else {
      score += need;
      if (fromPartner && v.last) {
        const lastPower = strength(v.last.combo, v.level);
        if (isBomb(v.last.combo) || isBomb(move)) score -= 3;
        else if (lastPower >= 12) score -= 1;
        if (p >= 14) score -= 0.8;
        if (mate <= 3) score -= 0.8;
      }
    }
    if (isBomb(move)) {
      // Close to finishing, a bomb buys the lead for the rest of the hand.
      if (after <= 1.2) score += 0.9;
      else if (foe > 10) score -= 0.45;
      if (leading && rest.length > 0) score -= 0.4;
      score -= 0.05 * Math.min(bombTier(move), 10);
    }
    out.push({ move, score });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** What the computer in the seat whose move it is would do. */
export function botAction(s: MatchState): Action | null {
  const due = returnDue(s);
  if (due !== null) return { type: 'return', seat: due, card: botReturn(s, due) };
  if (s.phase !== 'play') return null;
  const seat = s.turn;
  const best = rankMoves(viewFrom(s, seat))[0];
  if (best && (s.last === null || best.score > 0)) return { type: 'play', seat, combo: best.move };
  return { type: 'pass', seat };
}

/** Gives back the card the hand misses least. */
export function botReturn(s: MatchState, seat: Seat): number {
  const hand = handOf(s, seat);
  let best = -1;
  let bestCost = Number.POSITIVE_INFINITY;
  const tried = new Set<string>();
  for (const id of returnable(s.hands[seat] ?? [], s.level)) {
    const c = cardById(id);
    const name = `${c.rank}-${c.suit}`;
    if (tried.has(name)) continue;
    tried.add(name);
    const cost = planHand(
      hand.filter((x) => x.id !== id),
      s.level,
      2,
      3,
    ).cost;
    if (cost < bestCost - 1e-9) {
      bestCost = cost;
      best = id;
    }
  }
  return best;
}
