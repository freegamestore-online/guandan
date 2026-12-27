import { expect, it } from 'vitest';
import { rankMoves } from './bot';
import { readings } from './combos';
import { cards } from './helpers.testkit';

it('plays the stronger of its last two sets first', () => {
  const best = rankMoves({
    seat: 0,
    level: 2,
    hand: cards('rj KC'),
    last: { seat: 3, combo: readings(cards('6S'), 2)[0]! },
    counts: [2, 5, 4, 27],
    out: [],
  })[0]!;
  expect(best.move.cards[0]!.rank).toBe(17);
});
