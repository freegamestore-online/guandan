import { ACE, DECK } from '../game/cards';
import { type MatchState, newMatch } from '../game/match';
import type { View } from './columns';
import type { Lang } from './text';

const KEY = 'guandan.v1';

export interface Saved {
  readonly match: MatchState;
  readonly lang: Lang;
  readonly view: View;
  readonly wins: number;
  readonly losses: number;
}

export const freshMatch = (): MatchState => newMatch(Math.floor(Math.random() * 2 ** 31));

const isPair = (v: unknown): boolean =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && n <= ACE);

/** Whether stored data is a match this version can carry on with. */
function usable(m: MatchState | undefined): m is MatchState {
  if (!m || !isPair(m.levels) || !isPair(m.aceMisses)) return false;
  if (!Array.isArray(m.hands) || m.hands.length !== 4 || !Array.isArray(m.played)) return false;
  // Every card has to be somewhere exactly once.
  const all = [...m.hands.flat(), ...m.played];
  return (
    all.length === DECK.length &&
    new Set(all).size === DECK.length &&
    all.every((id) => id >= 0 && id < DECK.length)
  );
}

export function load(): Saved {
  const lang: Lang = navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  let s: Partial<Saved> = {};
  try {
    s = (JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}) as Partial<Saved>;
  } catch {
    // Storage is off or the data is damaged: start fresh.
  }
  return {
    match: usable(s.match) ? s.match : freshMatch(),
    lang: s.lang === 'en' || s.lang === 'zh' ? s.lang : lang,
    view: s.view === 'sets' ? 'sets' : 'rank',
    wins: Number(s.wins) || 0,
    losses: Number(s.losses) || 0,
  };
}

export function save(s: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Playing on without saving is fine.
  }
}
