import { act as settle, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { ACE } from './game/cards';
import { type MatchState, newMatch } from './game/match';

const KEY = 'guandan.v1';
const saved = (): { match: MatchState; wins: number; losses: number; lang: string } =>
  JSON.parse(localStorage.getItem(KEY) ?? '{}');
const put = (match: MatchState, extra: object = {}) =>
  localStorage.setItem(
    KEY,
    JSON.stringify({ match, lang: 'en', view: 'rank', wins: 0, losses: 0, ...extra }),
  );

const wait = (ms: number) => settle(() => void vi.advanceTimersByTime(ms));
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const prompt = () => document.querySelector('[data-prompt]')?.textContent ?? '';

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

/** Plays the way a person can: Hint then Play, or Pass, and the window buttons. */
function playUntil(done: (m: MatchState) => boolean, limit = 6000): void {
  for (let i = 0; i < limit; i++) {
    if (done(saved().match)) return;
    const next = screen.queryByRole('button', { name: /Start the hand|Next hand/ });
    if (next) {
      fireEvent.click(next);
      continue;
    }
    const give = screen.queryByRole('button', { name: 'Give back' });
    if (give) {
      const free = [...document.querySelectorAll<HTMLButtonElement>('[data-card]')].filter(
        (b) => !b.disabled,
      );
      expect(free.length).toBeGreaterThan(0);
      fireEvent.click(free[0] as HTMLButtonElement);
      fireEvent.click(give);
      continue;
    }
    if (button('Hint').disabled) {
      wait(400);
      continue;
    }
    if (/Nothing in your hand/.test(prompt())) {
      press('Pass');
      continue;
    }
    press('Hint');
    // Follow the advice to pass, as a careful player would.
    if (/Passing looks best/.test(prompt())) {
      press('Pass');
      continue;
    }
    press('Play');
    const choose = screen.queryByRole('dialog', { name: /How do you want/ });
    if (choose) fireEvent.click(within(choose).getAllByRole('button')[0] as HTMLElement);
  }
  throw new Error('ran out of steps');
}

describe('full games in the app', () => {
  it('plays a whole match to the end and starts another', () => {
    put(newMatch(3));
    start();
    playUntil((m) => m.phase === 'matchOver');
    const s = saved();
    expect(s.wins + s.losses).toBe(1);
    expect(s.match.levels[s.match.result?.winner ?? 0]).toBe(ACE);
    wait(1500);
    press('New match');
    expect(saved().match.handNo).toBe(1);
  });
});
