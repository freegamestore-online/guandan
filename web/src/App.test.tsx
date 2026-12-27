import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { cardById, DECK, shuffledDeck } from './game/cards';
import { type MatchState, type Seat, SEATS, startHand } from './game/match';
import { cards } from './game/helpers.testkit';

const KEY = 'guandan.v1';
const saved = (): { match: MatchState; wins: number; losses: number; lang: string } =>
  JSON.parse(localStorage.getItem(KEY) ?? '{}');
const put = (match: MatchState, extra: object = {}) =>
  localStorage.setItem(
    KEY,
    JSON.stringify({ match, lang: 'en', view: 'rank', wins: 0, losses: 0, ...extra }),
  );

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const cardButton = (id: number) => {
  const el = document.querySelector<HTMLButtonElement>(`[data-card="${id}"]`);
  if (!el) throw new Error(`card ${id} is not in the hand`);
  return el;
};
const prompt = () => document.querySelector('[data-prompt]')?.textContent ?? '';

/** A hand where seat 0 holds the given cards and the rest are dealt around. */
function table(mine: string, lead: Seat, levels: [number, number] = [2, 2]): MatchState {
  const own = cards(mine).map((c) => c.id);
  const rest = DECK.map((c) => c.id).filter((id) => !own.includes(id));
  const hands = SEATS.map((s) => (s === 0 ? own : rest.filter((_, i) => i % 3 === s - 1)));
  const used = new Set(hands.flat());
  expect(used.size).toBe(108);
  return startHand(
    {
      seed: 5,
      handNo: 1,
      levels,
      aceMisses: [0, 0],
      declarer: levels[0] === 2 ? null : 0,
      order: null,
      firstLead: lead,
    },
    hands,
  );
}

const start = () =>
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('playing in the app', () => {
  it('says why a play is refused and accepts it once it is right', () => {
    const mine = cards('3S 3C 4S 5S 6S 7C 9D');
    put(table('3S 3C 4S 5S 6S 7C 9D', 0));
    start();
    expect(prompt()).toBe('You lead. Play anything.');
    expect(button('Pass').disabled).toBe(true);
    expect(button('Play').disabled).toBe(true);
    const tap = (...at: number[]) => {
      for (const i of at) fireEvent.click(cardButton(mine[i]?.id ?? -1));
    };
    tap(0, 6);
    press('Play');
    expect(prompt()).toBe('These cards are not a play');
    tap(6, 2, 3, 4, 5);
    expect(prompt()).toBe('straight, up to 7');
    press('Play');
    expect(saved().match.hands[0]).toHaveLength(2);
    expect(saved().match.turn).toBe(1);
    expect(screen.getByRole('img', { name: /^straight: / })).toBeTruthy();
  });

  it('asks which play is meant when a wild card allows two', () => {
    const mine = cards('2H 5S 6S 7S 8S');
    put(table('2H 5S 6S 7S 8S KD', 0));
    start();
    for (const c of mine) fireEvent.click(cardButton(c.id));
    press('Play');
    const box = screen.queryByRole('dialog', { name: /How do you want/ });
    if (box) {
      // Both a straight and a straight flush are possible.
      fireEvent.click(within(box).getByRole('button', { name: /^straight flush/ }));
    }
    const last = saved().match.last?.combo;
    expect(last?.type).toBe('straightFlush');
  });

  it('switches to sets, picks a whole set at once, and to Chinese', () => {
    put(table('3S 3C 3D 3H 9S 9C KD', 0));
    start();
    press('Sets');
    const three = cards('3S')[0]?.id ?? -1;
    fireEvent.click(cardButton(three));
    expect(document.querySelectorAll('[aria-pressed="true"][data-card]')).toHaveLength(4);
    expect(prompt()).toBe('4-card bomb of 3s');
    press('Switch to Chinese');
    expect(prompt()).toBe('4 张炸弹 3');
    expect(button('出牌').disabled).toBe(false);
    expect(saved().lang).toBe('zh');
  });

  it('picks several cards with one slide', () => {
    put(table('3S 4C 5D 6H 9S 9C KD', 0));
    start();
    const hand = document.querySelector<HTMLElement>('[data-hand]') as HTMLElement;
    const at = (id: number) => {
      const s = cardButton(id).style;
      return {
        clientX: Number.parseFloat(s.left) + 5,
        clientY: Number.parseFloat(s.top) + 5,
        button: 0,
      };
    };
    const [a, b, c] = cards('3S 4C 5D').map((x) => x.id) as [number, number, number];
    fireEvent.pointerDown(hand, at(a));
    fireEvent.pointerMove(hand, at(b));
    fireEvent.pointerMove(hand, at(c));
    fireEvent.pointerUp(hand);
    expect(
      [...document.querySelectorAll('[aria-pressed="true"][data-card]')]
        .map((e) => Number(e.getAttribute('data-card')))
        .sort(),
    ).toEqual([a, b, c].sort());
  });

  it('shows the count of a player with ten cards or fewer, and hides it above that', () => {
    const m = table('3S 4C 5D 6H 9S 9C KD', 0);
    const [, right = [], top = [], left = []] = m.hands;
    put({
      ...m,
      hands: [m.hands[0] ?? [], right.slice(0, 10), top.slice(0, 11), left.slice(0, 1)],
      played: [...right.slice(10), ...top.slice(11), ...left.slice(1)],
    });
    start();
    const chip = (seat: number) => document.querySelector(`[data-seat="${seat}"]`)?.textContent;
    expect(chip(1)).toBe('HHao10 left');
    expect(chip(2)).toBe('MMei');
    expect(chip(3)).toBe('LLin1 left');
  });

  it('survives damaged storage and asks before a restart', () => {
    localStorage.setItem(KEY, '{"match":{"hands":[[1],[2]]},"lang":7');
    start();
    expect(document.querySelectorAll('[data-card]')).toHaveLength(27);
    const was = JSON.stringify(saved().match.hands);
    press('Restart');
    press('Keep playing');
    expect(JSON.stringify(saved().match.hands)).toBe(was);
    press('Restart');
    press('New match');
    expect(JSON.stringify(saved().match.hands)).not.toBe(was);
  });
});

it('the test deck is a real deck', () => {
  expect(new Set(shuffledDeck(1).cards.map((c) => c.id)).size).toBe(108);
  expect(cardById(0).rank).toBeGreaterThan(1);
});
