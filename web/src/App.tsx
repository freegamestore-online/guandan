import { GameConfirm, GameResultScreen, GameShell, GameTopbar, useGameSounds } from '@freegamestore/games';
import { useCallback, useEffect, useState } from 'react';
import { botAction } from './game/bot';
import { type Action, act, type MatchState, returnDue } from './game/match';
import { HandSheet, TributeSheet } from './ui/Between';
import { Rules } from './ui/Rules';
import { freshMatch, load, save } from './ui/storage';
import { Table } from './ui/Table';
import { TEXT, type Text } from './ui/text';

/** Time a computer player takes, and how long the last play stays up after a hand. */
const THINK = 850;
const THINK_FAST = 380;
const SETTLE = 1300;

export function App() {
  const [saved, setSaved] = useState(load);
  const [askRestart, setAskRestart] = useState(false);
  const { match, lang, view } = saved;
  const t = TEXT[lang];

  useEffect(() => save(saved), [saved]);
  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }, [lang]);

  const onAction = useCallback((a: Action) => {
    setSaved((s) => {
      let next: MatchState;
      try {
        next = act(s.match, a);
      } catch {
        // A second tap that arrived after the turn moved on.
        return s;
      }
      const over = next.phase === 'matchOver' && s.match.phase !== 'matchOver';
      const won = next.result?.winner === 0;
      return {
        ...s,
        match: next,
        wins: s.wins + (over && won ? 1 : 0),
        losses: s.losses + (over && !won ? 1 : 0),
      };
    });
  }, []);

  const restart = () => {
    setAskRestart(false);
    setSaved((s) => ({ ...s, match: freshMatch() }));
  };

  return (
    <GameShell
      topbar={
        <GameTopbar
          title={t.title}
          rules={<Rules lang={lang} />}
          about={
            <p>
              {t.about}{' '}
              <a href="https://freegamestore.online" target="_blank" rel="noopener noreferrer">
                freegamestore.online
              </a>
            </p>
          }
          onRestart={() => setAskRestart(true)}
          actions={
            <button
              type="button"
              aria-label={t.language}
              onClick={() => setSaved((s) => ({ ...s, lang: s.lang === 'en' ? 'zh' : 'en' }))}
              className="h-7 cursor-pointer rounded-md border-0 bg-transparent px-1 text-[0.8rem] font-bold text-ink"
            >
              {t.other}
            </button>
          }
        />
      }
    >
      <Round
        match={match}
        t={t}
        blocked={askRestart}
        wins={saved.wins}
        losses={saved.losses}
        onAction={onAction}
        onAgain={restart}
        table={(paused) => (
          <Table
            match={match}
            view={view}
            t={t}
            paused={paused}
            onAction={onAction}
            onView={(v) => setSaved((s) => ({ ...s, view: v }))}
          />
        )}
      />
      <GameConfirm
        open={askRestart}
        title={t.restart}
        message={t.restartMsg}
        confirmLabel={t.again}
        cancelLabel={t.cancel}
        variant="danger"
        onConfirm={restart}
        onCancel={() => setAskRestart(false)}
      />
    </GameShell>
  );
}

/** Runs the computer seats and the windows between hands. */
function Round({
  match,
  t,
  blocked,
  wins,
  losses,
  onAction,
  onAgain,
  table,
}: {
  match: MatchState;
  t: Text;
  blocked: boolean;
  wins: number;
  losses: number;
  onAction: (a: Action) => void;
  onAgain: () => void;
  table: (paused: boolean) => React.ReactNode;
}) {
  const [startedHand, setStartedHand] = useState(0);
  const [settled, setSettled] = useState<MatchState | null>(null);
  const sounds = useGameSounds();

  const over = match.phase === 'handOver' || match.phase === 'matchOver';
  const showTribute =
    match.phase === 'play' &&
    match.played.length === 0 &&
    match.last === null &&
    startedHand !== match.handNo &&
    (match.tributes.length > 0 || match.tributeCancelled);
  const paused = blocked || showTribute || over;

  useEffect(() => {
    if (paused) return;
    const seat = returnDue(match) ?? match.turn;
    if (seat === 0) return;
    const wait = (match.hands[0]?.length ?? 0) === 0 ? THINK_FAST : THINK;
    const timer = setTimeout(() => {
      const a = botAction(match);
      if (a) onAction(a);
    }, wait);
    return () => clearTimeout(timer);
  }, [match, paused, onAction]);

  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => {
      setSettled(match);
      if (match.result?.winner === 0) sounds.playLevelUp();
      else sounds.playGameOver();
    }, SETTLE);
    return () => clearTimeout(timer);
    // The sounds change identity on every render; only the hand ending matters.
  }, [match, over]);

  const result = settled === match && !blocked ? match.result : null;
  return (
    <>
      {table(paused)}
      {showTribute && !blocked && (
        <TributeSheet match={match} t={t} onStart={() => setStartedHand(match.handNo)} />
      )}
      {result && !result.matchWon && (
        <HandSheet match={match} result={result} t={t} onNext={() => onAction({ type: 'nextHand' })} />
      )}
      {result?.matchWon && (
        <GameResultScreen
          tone={result.winner === 0 ? 'win' : 'lose'}
          title={result.winner === 0 ? t.won : t.lost}
          message={result.winner === 0 ? t.wonMsg : t.lostMsg}
          stats={[
            { label: t.hands, value: match.handNo },
            { label: t.record, value: `${wins} / ${wins + losses}` },
          ]}
          action={{ label: t.again, onClick: onAgain }}
        />
      )}
    </>
  );
}
