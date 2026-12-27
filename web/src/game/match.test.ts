import { describe, expect, it } from 'vitest';
import { botAction, viewFrom } from './bot';
import { cardById, DECK, power } from './cards';
import { readings } from './combos';
import { cards } from './helpers.testkit';
import {
  act,
  type MatchState,
  newMatch,
  returnable,
  returnDue,
  score,
  type Seat,
  startHand,
  type Team,
} from './match';

/** Deals chosen cards; every other card is spread over the hands. */
function dealt(
  given: string[],
  opts: {
    levels?: [number, number];
    declarer?: Team | null;
    order?: Seat[] | null;
    aceMisses?: [number, number];
    exact?: boolean;
  } = {},
): MatchState {
  const all = cards(given.join(' '));
  let i = 0;
  const hands = given.map((g) => {
    const n = g.trim().split(/\s+/).length;
    const h = all.slice(i, i + n).map((c) => c.id);
    i += n;
    return h;
  });
  if (!opts.exact) {
    const used = new Set(all.map((c) => c.id));
    // Seats 3 and 1 pay in these tests: they get the lowest cards, so their named cards decide.
    const rest = DECK.filter((c) => !used.has(c.id))
      .sort((a, b) => a.rank - b.rank)
      .map((c) => c.id);
    for (const seat of [3, 1, 2, 0]) {
      const h = hands[seat] as number[];
      while (h.length < 27) h.push(rest.shift() as number);
    }
  }
  return startHand(
    {
      seed: 1,
      handNo: 2,
      levels: opts.levels ?? [2, 2],
      aceMisses: opts.aceMisses ?? [0, 0],
      declarer: opts.declarer ?? null,
      order: opts.order ?? null,
      firstLead: 0,
    },
    hands,
  );
}

const put = (s: MatchState, text: string): MatchState => {
  // Pick matching cards out of the hand of whoever is to move.
  const hand = [...(s.hands[s.turn] ?? [])];
  const picked = cards(text).map((want) => {
    const at = hand.findIndex((id) => {
      const c = cardById(id);
      return c.rank === want.rank && c.suit === want.suit;
    });
    if (at < 0) throw new Error(`not held: ${text}`);
    return cardById(hand.splice(at, 1)[0] as number);
  });
  const combo = readings(picked, s.level)[0];
  if (!combo) throw new Error('no reading');
  return act(s, { type: 'play', seat: s.turn, combo });
};
const pass = (s: MatchState): MatchState => act(s, { type: 'pass', seat: s.turn });

describe('tricks', () => {
  it('deals 27 cards each, all different', () => {
    const s = newMatch(42);
    expect(s.hands.map((h) => h.length)).toEqual([27, 27, 27, 27]);
    expect(new Set(s.hands.flat()).size).toBe(108);
    expect(s.level).toBe(2);
    expect(s.tributes).toEqual([]);
  });
  it('goes round until three pass, then the last player leads', () => {
    let s = dealt(['5S KS', '9S KC', '7S KD', '8S KH'], { exact: true });
    s = put(s, '5S');
    expect(s.turn).toBe(1);
    s = put(s, '9S');
    expect(() => put(s, '7S')).toThrow('Not a legal play');
    s = pass(pass(pass(s)));
    expect(s.turn).toBe(1);
    expect(s.last).toBeNull();
    expect(() => pass(s)).toThrow('The leader has to play');
  });
  it('lets a player who passed come back in the same trick', () => {
    let s = dealt(['5S KS', '9S KC', '7S QD', '8S TH'], { exact: true });
    s = put(s, '5S');
    s = pass(s);
    s = put(s, '7S');
    s = pass(s);
    s = pass(s);
    s = put(s, '9S');
    expect(s.last?.seat).toBe(1);
  });
  it('refuses plays out of turn and cards not held', () => {
    const s = dealt(['5S KS', '9S KC', '7S QD', '8S TH'], { exact: true });
    const combo = readings(cards('9S'), 2)[0]!;
    expect(() => act(s, { type: 'play', seat: 1, combo })).toThrow('Not your turn');
    expect(() => act(s, { type: 'play', seat: 0, combo })).toThrow('Cards not in hand');
  });
  it('hands the lead to the partner when nobody beats a last play', () => {
    let s = dealt(['AS', '9S KC', '7S QD', '8S TH'], { exact: true });
    s = put(s, 'AS');
    expect(s.out).toEqual([0]);
    s = pass(pass(pass(s)));
    expect(s.turn).toBe(2);
    expect(s.last).toBeNull();
  });
  it('skips players who are out, and a play over the last card keeps the lead', () => {
    let s = dealt(['5S', '9S KC 3C', '7S QD', '8S TH'], { exact: true });
    s = put(s, '5S');
    s = put(s, '9S');
    s = pass(pass(s));
    expect(s.turn).toBe(1);
    s = put(s, '3C');
    s = pass(pass(s));
    expect(s.turn).toBe(1);
  });
});

describe('end of a hand', () => {
  it('stops when both partners are out', () => {
    let s = dealt(['AS', '9S KC', '7S', '8S TH'], { exact: true });
    s = put(s, 'AS');
    s = pass(pass(pass(s)));
    s = put(s, '7S');
    expect(s.phase).toBe('handOver');
    expect(s.result).toMatchObject({ winner: 0, steps: 3, after: [5, 2] });
  });
  it('scores 3, 2 and 1 levels', () => {
    const base = { levels: [6, 9] as [number, number], aceMisses: [0, 0] as [number, number], declarer: 0 as Team };
    expect(score(base, [1, 3, 0, 2]).after).toEqual([6, 12]);
    expect(score(base, [1, 0, 3, 2]).after).toEqual([6, 11]);
    expect(score(base, [1, 0, 2, 3]).after).toEqual([6, 10]);
  });
  it('stops at ace, however many levels were won', () => {
    const base = { levels: [13, 9] as [number, number], aceMisses: [0, 0] as [number, number], declarer: 0 as Team };
    const r = score(base, [0, 2, 1, 3]);
    expect(r.after).toEqual([14, 9]);
    expect(r.matchWon).toBe(false);
  });
});

describe('level ace', () => {
  const base = { levels: [14, 14] as [number, number], aceMisses: [0, 0] as [number, number], declarer: 0 as Team };
  it('is won by declarers whose partner is not last', () => {
    expect(score(base, [0, 2, 1, 3]).matchWon).toBe(true);
    expect(score(base, [2, 1, 0, 3]).matchWon).toBe(true);
    expect(score(base, [0, 1, 3, 2]).matchWon).toBe(false);
  });
  it('is not won by the other side, even at ace themselves', () => {
    const r = score(base, [1, 3, 0, 2]);
    expect(r.matchWon).toBe(false);
    expect(r.aceMiss).toBe(0);
    expect(r.after).toEqual([14, 14]);
  });
  it('drops declarers to 2 after a third miss', () => {
    const r = score({ ...base, aceMisses: [2, 0] }, [1, 3, 0, 2]);
    expect(r.droppedBack).toBe(true);
    expect(r.after).toEqual([2, 14]);
    const own = score({ ...base, aceMisses: [2, 0] }, [0, 1, 3, 2]);
    expect(own.after).toEqual([2, 14]);
  });
});

describe('tribute', () => {
  it('last pays the first out, who gives back ten or lower; the payer leads', () => {
    let s = dealt(['3S', '4S', '5S', 'rj AS'], { order: [0, 1, 2, 3], declarer: 0 });
    expect(s.tributes).toMatchObject([{ from: 3, to: 0 }]);
    expect(cardById(s.tributes[0]!.card).rank).toBe(17);
    expect(s.hands[0]).toHaveLength(28);
    expect(returnDue(s)).toBe(0);
    const options = returnable(s.hands[0]!, s.level).map(cardById);
    expect(options.every((c) => c.rank <= 10 && c.rank !== 2)).toBe(true);
    expect(() => act(s, { type: 'return', seat: 0, card: s.tributes[0]!.card })).toThrow();
    s = act(s, { type: 'return', seat: 0, card: options[0]!.id });
    expect(s.phase).toBe('play');
    expect(s.hands.map((h) => h.length)).toEqual([27, 27, 27, 27]);
    expect(s.turn).toBe(3);
  });
  it('never takes a wild card', () => {
    const s = dealt(['3S', '4S', '5S', '9H 9H AS'], { order: [0, 1, 2, 3], declarer: 0, levels: [9, 2] });
    expect(cardById(s.tributes[0]!.card)).toMatchObject({ rank: 14 });
  });
  it('after a one-two both losers pay, the higher card to the first out', () => {
    let s = dealt(['3S', 'bj', '5S', 'rj'], { order: [2, 0, 1, 3], declarer: 0 });
    expect(s.tributes).toMatchObject([
      { from: 3, to: 2 },
      { from: 1, to: 0 },
    ]);
    while (s.phase === 'return') s = act(s, botAction(s)!);
    expect(s.turn).toBe(3);
    expect(s.hands.map((h) => h.length)).toEqual([27, 27, 27, 27]);
  });
  it('a tie goes to the payer who sits next after the first out', () => {
    const s = dealt(['3S', 'bj', '5S', 'bj'], { order: [2, 0, 1, 3], declarer: 0 });
    expect(s.tributes[0]).toMatchObject({ from: 3, to: 2 });
  });
  it('is called off by two red jokers on the paying side, and the first out leads', () => {
    const both = dealt(['3S', 'rj', '5S', 'rj'], { order: [2, 0, 1, 3], declarer: 0 });
    expect(both).toMatchObject({ tributeCancelled: true, turn: 2, phase: 'play' });
    const one = dealt(['3S', '4S', '5S', 'rj rj'], { order: [0, 1, 2, 3], declarer: 0 });
    expect(one.tributeCancelled).toBe(true);
    // A partner's red joker does not count when only the last player pays.
    const split = dealt(['3S', 'rj', '5S', 'rj'], { order: [0, 1, 2, 3], declarer: 0 });
    expect(split.tributeCancelled).toBe(false);
  });
});

describe('computer players', () => {
  it('see only their own cards and public counts', () => {
    const s = newMatch(9);
    const v = viewFrom(s, 1);
    expect(v.hand.map((c) => c.id).sort()).toEqual([...s.hands[1]!].sort());
    expect(v.counts).toEqual([27, 27, 27, 27]);
    expect(JSON.stringify(v)).not.toContain('hands');
  });

  it('play whole matches to the end, legally, with every card accounted for', () => {
    let hands = 0;
    const wins = [0, 0];
    let slowest = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let s = newMatch(seed * 7919);
      for (let step = 0; s.phase !== 'matchOver'; step++) {
        expect(step).toBeLessThan(20000);
        if (s.phase === 'handOver') {
          hands++;
          s = act(s, { type: 'nextHand' });
          continue;
        }
        const t = performance.now();
        const a = botAction(s);
        slowest = Math.max(slowest, performance.now() - t);
        s = act(s, a!);
        const held = s.hands.flat();
        expect(held.length + s.played.length).toBe(108);
        expect(new Set([...held, ...s.played]).size).toBe(108);
      }
      wins[s.result!.winner]!++;
      expect(s.levels[s.result!.winner]).toBe(14);
    }
    console.info(`matches 12, hands ${hands}, wins ${wins.join('-')}, slowest move ${slowest.toFixed(0)} ms`);
  });

  it('beat players who always make the smallest legal play', async () => {
    const { listMoves } = await import('./moves');
    const { handOf } = await import('./match');
    let won = 0;
    const total = 60;
    for (let i = 0; i < total; i++) {
      let s = newMatch(1000 + i);
      const smart = i % 2;
      while (s.phase === 'play') {
        if (s.turn % 2 === smart) s = act(s, botAction(s)!);
        else {
          const m = listMoves(handOf(s, s.turn), s.level, s.last?.combo ?? null).sort(
            (a, b) => a.cards.length - b.cards.length || power(a.rank, s.level) - power(b.rank, s.level),
          )[0];
          s = act(s, m ? { type: 'play', seat: s.turn, combo: m } : { type: 'pass', seat: s.turn });
        }
      }
      if (s.result!.winner === smart) won++;
    }
    console.info(`won ${won} of ${total} hands`);
    expect(won).toBeGreaterThan(total * 0.8);
  });
});
