import { expect, it } from 'vitest';
import { DECK } from '../game/cards';

it('deals from two full decks', () => {
  expect(DECK).toHaveLength(108);
  expect(new Set(DECK.map((c) => c.id)).size).toBe(108);
});
