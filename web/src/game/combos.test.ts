import { describe, expect, it } from 'vitest';
import { DECK, isWild, nextRandom, shuffledDeck } from './cards';
import { beats, displayOrder, legalReadings, readings } from './combos';
import { cards } from './helpers.testkit';
import { listMoves } from './moves';

const read = (t: string, level = 2) => readings(cards(t), level).map((c) => [c.type, c.key]);
const top = (t: string, level = 2) => {
  const c = readings(cards(t), level)[0];
  if (!c) throw new Error(`not a play: ${t}`);
  return c;
};

describe('deck', () => {
  it('is two full decks with four jokers and two wild cards', () => {
    expect(DECK).toHaveLength(108);
    expect(DECK.filter((c) => c.rank === 16)).toHaveLength(2);
    expect(DECK.filter((c) => c.rank === 17)).toHaveLength(2);
    for (let l = 2; l <= 14; l++) expect(DECK.filter((c) => isWild(c, l))).toHaveLength(2);
    expect(new Set(shuffledDeck(5).cards.map((c) => c.id)).size).toBe(108);
  });
});

describe('ordinary plays', () => {
  it('singles, pairs and triples follow the level order', () => {
    expect(beats(top('2S'), top('AS'))).toBe(true); // level 2
    expect(beats(top('2S', 5), top('3S', 5))).toBe(false);
    expect(beats(top('5S', 5), top('AS', 5))).toBe(true);
    expect(beats(top('bj'), top('2S'))).toBe(true);
    expect(beats(top('rj'), top('bj'))).toBe(true);
    expect(beats(top('rj rj'), top('2S 2C'))).toBe(true);
    expect(read('bj rj')).toEqual([]);
    expect(read('bj bj rj')).toEqual([]);
    expect(read('7S 7C 7D')).toEqual([['triple', 7]]);
    expect(beats(top('7S'), top('7H'))).toBe(false);
    expect(beats(top('9S 9C'), top('8S'))).toBe(false);
  });
  it('full houses compare by the triple', () => {
    expect(read('7S 7C 7D 3S 3C')).toEqual([['fullHouse', 7]]);
    expect(beats(top('8S 8C 8D 3S 3C'), top('7S 7C 7D AS AC'))).toBe(true);
    expect(read('7S 7C 7D bj bj')).toEqual([['fullHouse', 7]]);
    expect(read('7S 7C 7D bj rj')).toEqual([]);
    expect(read('7S 7C 7D 3S 4C')).toEqual([]);
  });
  it('straights are five long, ace high or low, never round the corner', () => {
    expect(read('AS 2C 3D 4S 5S', 9)).toEqual([['straight', 5]]);
    expect(read('TS JC QD KS AS', 9)).toEqual([['straight', 14]]);
    expect(read('QS KC AD 2S 3S', 9)).toEqual([]);
    expect(read('3S 4C 5D 6S', 9)).toEqual([]);
    expect(read('3S 4C 5D 6S 7S 8S', 9)).toEqual([]);
    expect(read('KS AC bj TS JS', 9)).toEqual([]);
  });
  it('level cards keep their natural place in a run', () => {
    expect(read('5S 6C 7D 8S 9S', 7)).toEqual([['straight', 9]]);
    expect(beats(top('6S 7C 8D 9S TS', 7), top('5S 6C 7D 8S 9S', 7))).toBe(true);
    expect(read('6S 6C 7D 7S 8S 8C', 7)).toEqual([['tube', 8]]);
  });
  it('tubes and plates', () => {
    expect(read('AS AC 2D 2S 3S 3C', 9)).toEqual([['tube', 3]]);
    expect(read('QS QC KD KS AS AC', 9)).toEqual([['tube', 14]]);
    expect(read('KS KC AD AS 2S 2C', 9)).toEqual([]);
    expect(read('AS AC AD 2S 2C 2D', 9)).toEqual([['plate', 2]]);
    expect(read('KS KC KD AS AC AD', 9)).toEqual([['plate', 14]]);
    expect(read('3S 3C 3D 5S 5C 5D', 9)).toEqual([]);
    expect(read('3S 3C 4D 4S 5S 5C 6S 6C', 9)).toEqual([]);
  });
});

describe('bombs', () => {
  it('rank four, five, straight flush, six and up, four jokers', () => {
    const order = [
      top('AS AC AD AS', 9),
      top('3S 3C 3D 3S 3C', 9),
      top('AS 2S 3S 4S 5S', 9),
      top('TS JS QS KS AS', 9),
      top('3S 3C 3D 3S 3C 3H', 9),
      top('3S 3C 3D 3S 3C 3H 3H', 9),
      top('4S 4C 4D 4S 4C 4D 4H 4H', 9),
      top('4S 4C 4D 4S 4C 4D 4H 4H 9H 9H', 9),
      top('bj bj rj rj', 9),
    ];
    for (let i = 0; i < order.length; i++) {
      for (let j = 0; j < order.length; j++) {
        expect(beats(order[i]!, order[j]!)).toBe(i > j);
      }
    }
  });
  it('beat every ordinary play, and level bombs lead their size', () => {
    expect(beats(top('3S 3C 3D 3S', 9), top('rj rj', 9))).toBe(true);
    expect(beats(top('9S 9C 9D 9S', 9), top('AS AC AD AS', 9))).toBe(true);
    expect(beats(top('rj rj', 9), top('3S 3C 3D 3S', 9))).toBe(false);
  });
});

describe('wild cards', () => {
  it('fill any place but a joker', () => {
    expect(read('7S 7C 9H', 9)).toEqual([['triple', 7]]);
    expect(read('7S 7C 7D 9H', 9)).toEqual([['bomb', 7]]);
    expect(read('9H', 9)).toEqual([['single', 15]]);
    expect(read('9H 9H', 9)).toEqual([['pair', 15]]);
    expect(read('bj 9H', 9)).toEqual([]);
    expect(read('bj bj rj 9H', 9)).toEqual([]);
    expect(read('7S 7C 8D 8S 9H', 9)).toEqual([
      ['fullHouse', 8],
      ['fullHouse', 7],
    ]);
  });
  it('take the strongest end of a run and can make a straight flush', () => {
    expect(read('3S 4C 5D 6S 9H', 9)).toEqual([
      ['straight', 7],
      ['straight', 6],
    ]);
    expect(read('3S 4S 6S 7S 9H', 9)).toEqual([['straightFlush', 7]]);
    expect(read('AS 3S 4S 9H 9H', 9)).toEqual([['straightFlush', 5]]);
  });
  it('offer both a tube and a plate when the cards allow either', () => {
    const options = legalReadings(cards('3S 3C 4D 4S 9H 9H'), 9, null);
    expect(options.map((o) => [o.type, o.key]).sort()).toEqual([
      ['plate', 4],
      ['tube', 5],
    ]);
  });
  it('are shown where they stand', () => {
    const c = top('3S 4C 6S 7S 9H', 9);
    expect(displayOrder(c, 9).map((x) => x.rank)).toEqual([3, 4, 9, 6, 7]);
    const low = top('AS 2C 3S 4S 9H', 9);
    expect(displayOrder(low, 9).map((x) => x.rank)).toEqual([14, 2, 3, 4, 9]);
  });
});

describe('move list', () => {
  it('only holds legal plays, and misses no type and strength (checked against every subset)', () => {
    let seed = 11;
    for (let round = 0; round < 60; round++) {
      const level = 2 + (round % 13);
      const d = shuffledDeck(seed);
      seed = d.seed;
      // Small hands with both wild cards pushed in, so all subsets can be checked.
      const wild = d.cards.filter((c) => isWild(c, level)).slice(0, round % 3);
      const low = d.cards.filter((c) => !isWild(c, level) && (round % 2 ? c.rank < 9 : true));
      const hand = [...wild, ...low.slice(0, 11 - wild.length)];
      const moves = listMoves(hand, level, null);
      for (const m of moves) {
        expect(new Set(m.cards.map((c) => c.id)).size).toBe(m.cards.length);
        expect(readings(m.cards, level).some((r) => r.type === m.type && r.key === m.key)).toBe(
          true,
        );
      }
      const listed = new Set(moves.map((m) => `${m.type}/${m.cards.length}/${m.key}`));
      for (let mask = 1; mask < 1 << hand.length; mask++) {
        const sub = hand.filter((_, i) => mask & (1 << i));
        if (sub.length > 10) continue;
        for (const r of readings(sub, level)) {
          expect(listed.has(`${r.type}/${sub.length}/${r.key}`)).toBe(true);
        }
      }
    }
    expect(nextRandom(1).value).toBeLessThan(1);
  });
});
