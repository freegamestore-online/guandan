import { ACE, BLACK_JOKER, type Card, isWild, power, RED_JOKER } from './cards';
import { naturalRank } from './combos';

/**
 * Splits a hand into plays. `cost` estimates how many turns the hand still
 * needs, counting strong plays as partial turns and bombs as turns won back.
 * Lower is better. Computer players compare hands with it, and the "Sets" view
 * of a hand shows its groups.
 */
export interface Plan {
  readonly cost: number;
  readonly groups: readonly (readonly Card[])[];
}

const f = (rank: number, level: number): number => (power(rank, level) - 2) / 15;

function setCost(size: number, rank: number, level: number): number {
  const v = f(rank, level);
  if (size === 1) return 1.15 - 0.8 * v;
  if (size === 2) return 1.08 - 0.65 * v;
  if (size === 3) return 1.0 - 0.5 * v;
  return -0.45 - 0.12 * (size - 4) - 0.1 * v;
}

const RUN_COST = { straight: 0.95, tube: 0.9, plate: 0.8 };
const FLUSH_COST = -0.62;

interface Node {
  /** Cards left, grouped by rank (index 2-17). */
  readonly by: readonly (readonly Card[])[];
  readonly wilds: readonly Card[];
  readonly spent: number;
  readonly groups: readonly (readonly Card[])[];
}

/** Everything that is not a run: sets of a rank, with full houses and bombs. */
function settle(n: Node, level: number): Plan {
  const groups = [...n.groups];
  let cost = n.spent;
  const sets: Card[][] = [];
  for (let r = 2; r <= ACE; r++) {
    const g = n.by[r];
    if (g && g.length > 0) sets.push([...g]);
  }
  const jokers = [...(n.by[BLACK_JOKER] ?? []), ...(n.by[RED_JOKER] ?? [])];

  // Each wild card goes where it saves the most, or stays a single level card.
  const loose: Card[] = [];
  for (const w of n.wilds) {
    let best: Card[] | null = null;
    let gain = setCost(1, level, level) * 0.75;
    for (const g of sets) {
      const rank = (g[0] as Card).rank;
      const saved = setCost(g.length, rank, level) - setCost(g.length + 1, rank, level);
      if (saved + setCost(1, level, level) > gain + 0.45) {
        gain = saved + setCost(1, level, level) - 0.45;
        best = g;
      }
    }
    if (best) best.push(w);
    else loose.push(w);
  }
  if (loose.length > 0) sets.push(loose);

  const pairs: Card[][] = [];
  const triples: Card[][] = [];
  const rankOf = (g: Card[]): number => g.find((c) => !isWild(c, level))?.rank ?? level;
  for (const g of sets) {
    cost += setCost(g.length, rankOf(g), level);
    if (g.length === 2) pairs.push(g);
    else if (g.length === 3) triples.push(g);
    else groups.push(g);
  }
  // Low pairs travel with triples as full houses.
  const byPower = (a: Card[], b: Card[]) => power(rankOf(a), level) - power(rankOf(b), level);
  pairs.sort(byPower);
  triples.sort(byPower);
  while (pairs.length > 0 && triples.length > 0) {
    const p = pairs[0] as Card[];
    if (power(rankOf(p), level) >= ACE) break;
    pairs.shift();
    const t = triples.shift() as Card[];
    cost -= setCost(2, rankOf(p), level) - 0.05;
    groups.push([...t, ...p]);
  }
  groups.push(...pairs, ...triples);

  if (jokers.length === 4) {
    cost -= 1.4;
    groups.push(jokers);
  } else {
    for (const rank of [BLACK_JOKER, RED_JOKER]) {
      const g = jokers.filter((c) => c.rank === rank);
      if (g.length > 0) {
        cost += setCost(g.length, rank, level);
        groups.push(g);
      }
    }
  }
  return { cost, groups };
}

/** Removes a run from the node, or returns null when it does not fit. */
function takeRun(
  n: Node,
  low: number,
  length: number,
  each: number,
  suit: number | null,
  cost: number,
): Node | null {
  let missing = 0;
  const by = [...n.by];
  const taken: Card[] = [];
  for (let p = low; p < low + length; p++) {
    const r = naturalRank(p);
    const pool = by[r] ?? [];
    let pick: readonly Card[];
    if (suit === null) pick = pool.slice(0, each);
    else {
      const c = pool.find((x) => x.suit === suit);
      pick = c ? [c] : [];
    }
    missing += each - pick.length;
    if (missing > n.wilds.length) return null;
    taken.push(...pick);
    by[r] = pool.filter((c) => !pick.includes(c));
  }
  return {
    by,
    wilds: n.wilds.slice(missing),
    spent: n.spent + cost - low * 0.005,
    groups: [...n.groups, [...taken, ...n.wilds.slice(0, missing)]],
  };
}

function expand(n: Node, allowWild: boolean): Node[] {
  const base: Node = allowWild ? n : { ...n, wilds: [] };
  const out: Node[] = [];
  const add = (x: Node | null) => {
    if (x) out.push(allowWild ? x : { ...x, wilds: n.wilds });
  };
  for (let low = 1; low <= 10; low++) {
    for (let suit = 0; suit < 4; suit++) add(takeRun(base, low, 5, 1, suit, FLUSH_COST));
    add(takeRun(base, low, 5, 1, null, RUN_COST.straight));
  }
  for (let low = 1; low <= 12; low++) add(takeRun(base, low, 3, 2, null, RUN_COST.tube));
  for (let low = 1; low <= 13; low++) add(takeRun(base, low, 2, 3, null, RUN_COST.plate));
  return out;
}

/** Beam search over the runs worth pulling out of a hand. */
export function planHand(hand: readonly Card[], level: number, beam = 5, depth = 4): Plan {
  const by: Card[][] = Array.from({ length: 18 }, () => []);
  const wilds: Card[] = [];
  for (const c of hand) {
    if (isWild(c, level)) wilds.push(c);
    else (by[c.rank] as Card[]).push(c);
  }
  let frontier: { node: Node; plan: Plan }[] = [];
  const root: Node = { by, wilds, spent: 0, groups: [] };
  frontier.push({ node: root, plan: settle(root, level) });
  let best = (frontier[0] as { plan: Plan }).plan;
  if (hand.length < 5) return best;
  for (let d = 0; d < depth; d++) {
    const next: { node: Node; plan: Plan }[] = [];
    for (const { node } of frontier) {
      for (const child of expand(node, true)) {
        next.push({ node: child, plan: settle(child, level) });
      }
    }
    if (next.length === 0) break;
    next.sort((a, b) => a.plan.cost - b.plan.cost);
    const top = next[0] as { plan: Plan };
    if (top.plan.cost >= best.cost - 1e-9) break;
    best = top.plan;
    frontier = next.slice(0, beam);
  }
  return best;
}
