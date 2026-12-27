import { type Card, power, sortCards } from '../game/cards';
import { bombTier, displayOrder, readings } from '../game/combos';
import { planHand } from '../game/plan';

export type View = 'rank' | 'sets';

export interface Column {
  readonly cards: readonly Card[];
  /** Columns of one group are picked together in the sets view. */
  readonly group: number;
}

/** Most cards in one column. Sets run to six so a run of pairs or triples stays whole. */
const TALLEST = 5;
const TALLEST_SET = 6;

function split(cards: readonly Card[], group: number, tallest: number): Column[] {
  if (cards.length <= tallest) return [{ cards, group }];
  const half = Math.ceil(cards.length / 2);
  return [
    { cards: cards.slice(0, half), group },
    { cards: cards.slice(half), group },
  ];
}

/** The hand as columns: one per rank, or one per suggested play. */
export function handColumns(hand: readonly Card[], level: number, view: View): Column[] {
  if (view === 'rank') {
    const byRank = new Map<number, Card[]>();
    for (const c of sortCards(hand, level)) {
      const g = byRank.get(c.rank);
      if (g) g.push(c);
      else byRank.set(c.rank, [c]);
    }
    return [...byRank.values()].flatMap((g, i) => split(g, i, TALLEST));
  }
  const groups = planHand(hand, level).groups.map((g) => {
    const combo = readings(g, level)[0];
    return {
      cards: combo ? displayOrder(combo, level) : sortCards(g, level),
      tier: combo ? bombTier(combo) : 0,
      size: g.length >= 5 ? 1 : 0,
      key: combo?.key ?? Math.max(...g.map((c) => power(c.rank, level))),
    };
  });
  groups.sort(
    (a, b) =>
      b.tier - a.tier || b.size - a.size || b.key - a.key || b.cards.length - a.cards.length,
  );
  return groups.flatMap((g, i) => split(g.cards, i, TALLEST_SET));
}
