import { useGameSounds } from '@freegamestore/games';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BLACK_JOKER, cardById, isWild, rankLabel, RED_JOKER } from '../game/cards';
import { rankMoves, viewFrom } from '../game/bot';
import { type Combo, isBomb, legalReadings, naturalRank, readings } from '../game/combos';
import {
  type Action,
  handOf,
  type MatchState,
  partnerOf,
  returnable,
  returnDue,
  type Seat,
} from '../game/match';
import { listMoves } from '../game/moves';
import { handColumns, type View } from './columns';
import { Hand } from './Hand';
import { type Box, tableLayout } from './layout';
import { CardFace, cardName, Pip } from './PlayingCard';
import { At, Fan, PlayView, SeatChip } from './Seat';
import { Sheet, SheetButton } from './Sheet';
import type { Text } from './text';
import { useSize } from './useSize';

const ME: Seat = 0;
const NONE: ReadonlySet<number> = new Set();
const RUNS = new Set(['straight', 'tube', 'plate', 'straightFlush']);

interface Props {
  match: MatchState;
  view: View;
  t: Text;
  /** A window over the table is open, so nobody moves. */
  paused: boolean;
  onAction: (a: Action) => void;
  onView: (v: View) => void;
}

export function comboName(c: Combo, t: Text): string {
  const top = c.cards.length === 1 && c.cards[0] ? cardName(c.cards[0], t) : '';
  if (top) return top;
  if (c.type === 'jokerBomb') return t.types.jokerBomb;
  if (RUNS.has(c.type)) return t.upTo(t.types[c.type], rankLabel(naturalRank(c.rank)));
  const rank =
    c.rank === RED_JOKER ? t.redJoker : c.rank === BLACK_JOKER ? t.blackJoker : rankLabel(c.rank);
  return c.type === 'bomb' ? t.bombOf(c.cards.length, rank) : t.setOf(t.types[c.type], rank);
}

export function Table({ match, view, t, paused, onAction, onView }: Props) {
  const [ref, size] = useSize();
  const [selected, setSelected] = useState<ReadonlySet<number>>(NONE);
  const [note, setNote] = useState('');
  const [choice, setChoice] = useState<readonly Combo[] | null>(null);
  const [hintAt, setHintAt] = useState(0);
  const sounds = useGameSounds();

  const { level } = match;
  const hand = useMemo(() => handOf(match, ME), [match]);
  const columns = useMemo(() => handColumns(hand, level, view), [hand, level, view]);
  const layout = useMemo(
    () => tableLayout(size.w, size.h, columns.map((c) => c.cards.length)),
    [size, columns],
  );

  const giving = returnDue(match) === ME;
  const allowed = useMemo(
    () => (giving ? new Set(returnable(match.hands[ME] ?? [], level)) : null),
    [giving, match, level],
  );
  const myTurn = !paused && match.phase === 'play' && match.turn === ME;
  const toBeat = match.last?.combo ?? null;
  const canPlay = useMemo(
    () => myTurn && listMoves(hand, level, toBeat).length > 0,
    [myTurn, hand, level, toBeat],
  );
  const picked = useMemo(() => hand.filter((c) => selected.has(c.id)), [hand, selected]);
  const legal = useMemo(
    () => (picked.length > 0 ? legalReadings(picked, level, toBeat) : []),
    [picked, level, toBeat],
  );

  // A new turn starts the hints over and clears old notes, but keeps cards picked early.
  const turnKey = `${match.handNo}-${match.played.length}-${match.turn}-${match.phase}`;
  const [seenTurn, setSeenTurn] = useState(turnKey);
  if (seenTurn !== turnKey) {
    setSeenTurn(turnKey);
    setHintAt(0);
    setNote('');
    if (giving) setSelected(NONE);
  }

  // Sounds follow what happened on the table.
  const before = useRef(match);
  useEffect(() => {
    const was = before.current;
    before.current = match;
    if (was === match || was.handNo !== match.handNo) return;
    if (match.played.length > was.played.length) {
      if (match.last && isBomb(match.last.combo)) {
        sounds.playDrop();
        sounds.playClear();
      } else sounds.playMove();
    } else if (match.phase === 'play' && match.turn === ME && was.turn !== ME) sounds.playTick();
  }, [match, sounds]);

  const pick = (next: ReadonlySet<number>) => {
    setNote('');
    // Only one card goes back, so a new pick replaces the old one.
    if (giving) {
      const added = [...next].filter((id) => !selected.has(id));
      setSelected(new Set(added.length > 0 ? added.slice(-1) : []));
    } else setSelected(next);
  };

  const send = (combo: Combo) => {
    setChoice(null);
    setSelected(NONE);
    onAction({ type: 'play', seat: ME, combo });
  };

  const playPicked = () => {
    if (giving) {
      const card = [...selected][0];
      if (card === undefined || !allowed?.has(card)) {
        setNote(t.giveBad);
        sounds.playError();
        return;
      }
      setSelected(NONE);
      onAction({ type: 'return', seat: ME, card });
      return;
    }
    if (!myTurn) return;
    if (legal.length > 1) setChoice(legal);
    else if (legal[0]) send(legal[0]);
    else {
      const known = readings(picked, level).length > 0;
      setNote(known && toBeat ? t.tooLow(comboName(toBeat, t)) : t.notPlay);
      sounds.playError();
    }
  };

  const hint = () => {
    const ranked = rankMoves(viewFrom(match, ME));
    const best = ranked[hintAt % Math.max(1, ranked.length)];
    if (!best) {
      setNote(t.cannot);
      return;
    }
    setSelected(new Set(best.move.cards.map((c) => c.id)));
    setNote(
      hintAt === 0 && toBeat && best.score <= 0
        ? `${t.letIt}: ${comboName(best.move, t)}`
        : comboName(best.move, t),
    );
    setHintAt(hintAt + 1);
  };

  const pass = () => {
    setSelected(NONE);
    onAction({ type: 'pass', seat: ME });
  };

  let prompt = note;
  if (!prompt) {
    if (giving) {
      const got = match.tributes.find((x) => x.to === ME);
      prompt = got ? t.giveShort(cardName(cardById(got.card), t)) : '';
    } else if (match.phase === 'return') {
      const due = returnDue(match);
      prompt = due === null ? '' : t.waitBack(t.names[due] ?? '');
    } else if (match.phase !== 'play') prompt = '';
    else if (hand.length === 0) prompt = t.watching;
    else if (legal[0] && picked.length > 0) prompt = comboName(legal[0], t);
    else if (match.turn !== ME) prompt = t.thinking(t.names[match.turn] ?? '');
    else if (!match.last) prompt = t.lead;
    else if (!canPlay) prompt = t.cannot;
    else prompt = t.beat(t.names[match.last.seat] ?? '', comboName(match.last.combo, t));
  }

  const bombed = match.last && isBomb(match.last.combo) ? match.played.length : 0;
  const wide = size.w >= 520;
  const chip = (seat: Seat) => (
    <SeatChip
      seat={seat}
      active={match.phase === 'return' ? returnDue(match) === seat : match.turn === seat && match.phase === 'play'}
      left={match.hands[seat]?.length ?? 0}
      place={match.result ? match.result.order.indexOf(seat) : match.out.indexOf(seat)}
      t={t}
    />
  );
  const cards = (seat: Seat, room: number) => (
    <PlayView
      key={match.table[seat]?.kind === 'play' ? `${match.handNo}-${seat}-${playId(match, seat)}` : 'none'}
      play={match.table[seat] ?? null}
      level={level}
      pw={layout.pw}
      ph={layout.ph}
      room={room}
      t={t}
    />
  );
  const said = (
    <p
      role="status"
      data-prompt
      className={`m-0 min-w-0 text-balance text-[0.82rem] font-semibold leading-tight text-felt-ink ${wide ? 'line-clamp-2' : 'truncate'}`}
    >
      {prompt}
    </p>
  );
  const partner = partnerOf(ME);
  const button =
    'h-11 min-w-0 cursor-pointer touch-manipulation rounded-xl border-0 px-3 text-[0.9rem] font-bold transition-transform enabled:active:scale-95 disabled:cursor-default disabled:opacity-45 focus-visible:outline-3 focus-visible:outline-gold';

  return (
    <div
      ref={ref}
      data-table
      className="absolute inset-0 overflow-hidden bg-radial from-felt to-felt-deep"
      onPointerDown={(e) => {
        // A tap on the empty table puts all picked cards down.
        if (e.target === e.currentTarget && !giving) setSelected(NONE);
      }}
    >
      {size.w > 0 && (
        <>
          <div
            key={bombed}
            className={`pointer-events-none absolute inset-0 ${bombed ? 'animate-shake motion-reduce:animate-none' : ''}`}
          >
            <Corner level={level} match={match} tight={layout.tight} t={t} />
            <At
              box={layout.partner}
              className={`flex items-center justify-start gap-1 ${layout.partnerInline ? 'justify-center pt-0.5' : 'flex-col pt-0.5'}`}
            >
              {chip(partner)}
              <Slot>{cards(partner, layout.partner.w - (layout.partnerInline ? 130 : 0))}</Slot>
            </At>
            <At box={layout.left} className="flex flex-col items-start gap-1">
              {chip(3)}
              <Slot side="left">{cards(3, layout.left.w)}</Slot>
            </At>
            <At box={layout.right} className="flex flex-col items-end gap-1">
              {chip(1)}
              <Slot side="right">{cards(1, layout.right.w)}</Slot>
            </At>
            <At box={layout.me} className="flex flex-col items-center justify-end gap-1">
              {!wide && <div className="flex h-7 w-full items-center justify-center">{said}</div>}
              <Slot>{cards(ME, layout.me.w)}</Slot>
            </At>
            {bombed > 0 && (
              <Center box={layout.felt}>
                <span className="animate-boom font-display text-5xl font-extrabold text-gold opacity-0 [text-shadow:0_2px_0_rgb(0_0_0/0.5),0_0_24px_rgb(0_0_0/0.6)] motion-reduce:hidden">
                  {t.bomb}
                </span>
              </Center>
            )}
          </div>

          <At box={layout.actions} className="flex items-center gap-1.5 px-2">
            <button
              type="button"
              className={`${button} ${wide ? '' : 'flex-1'} bg-felt-deep text-felt-ink`}
              onClick={() => onView(view === 'rank' ? 'sets' : 'rank')}
            >
              {view === 'rank' ? t.bySets : t.byRank}
            </button>
            <button
              type="button"
              className={`${button} ${wide ? '' : 'flex-1'} bg-felt-deep text-felt-ink`}
              disabled={!myTurn}
              onClick={hint}
            >
              {t.hint}
            </button>
            {wide && <div className="flex min-w-0 flex-1 justify-center text-center">{said}</div>}
            {giving ? (
              <button
                type="button"
                className={`${button} ${wide ? 'min-w-28' : 'flex-2'} bg-gold text-card-ink`}
                disabled={paused || selected.size === 0}
                onClick={playPicked}
              >
                {t.give}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={`${button} ${wide ? 'min-w-20' : 'flex-1'} ${myTurn && !canPlay ? 'bg-gold text-card-ink' : 'bg-card text-card-ink'}`}
                  disabled={!myTurn || !match.last}
                  onClick={pass}
                >
                  {t.pass}
                </button>
                <button
                  type="button"
                  className={`${button} ${wide ? 'min-w-20' : 'flex-1'} bg-gold text-card-ink`}
                  disabled={!myTurn || picked.length === 0}
                  onClick={playPicked}
                >
                  {t.play}
                </button>
              </>
            )}
          </At>

          <At box={layout.hand}>
            <Hand
              columns={columns}
              layout={layout}
              level={level}
              selected={selected}
              allowed={allowed}
              wholeGroups={view === 'sets'}
              t={t}
              onChange={pick}
            />
          </At>
        </>
      )}

      {choice && (
        <Sheet label={t.chooseType} onClose={() => setChoice(null)}>
          <h2 className="m-0 text-base font-bold text-ink">{t.chooseType}</h2>
          {choice.map((c) => (
            <button
              key={c.type}
              type="button"
              className="flex w-full cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-paper p-3 text-[0.9rem] font-bold text-ink"
              onClick={() => send(c)}
            >
              <Fan combo={c} level={level} pw={40} ph={56} room={230} t={t} />
              {comboName(c, t)}
            </button>
          ))}
          <SheetButton quiet onClick={() => setChoice(null)}>
            {t.clear}
          </SheetButton>
        </Sheet>
      )}
    </div>
  );
}

/** Changes whenever a seat puts down something new, so its cards land again. */
const playId = (m: MatchState, seat: Seat): string => {
  const p = m.table[seat];
  return p?.kind === 'play' ? p.combo.cards.map((c) => c.id).join('.') : '';
};

function Slot({ side, children }: { side?: 'left' | 'right'; children: React.ReactNode }) {
  const at = side === 'left' ? 'justify-start' : side === 'right' ? 'justify-end' : 'justify-center';
  return <div className={`flex min-h-0 items-center ${side ? 'w-full' : ''} ${at}`}>{children}</div>;
}

function Center({ box, children }: { box: Box; children: React.ReactNode }) {
  return (
    <At box={box} className="z-20 flex items-center justify-center">
      {children}
    </At>
  );
}

/** Which level is played, which card is wild, and how far each side has climbed. */
function Corner({
  level,
  match,
  tight,
  t,
}: {
  level: number;
  match: MatchState;
  tight: boolean;
  t: Text;
}) {
  const wildCard = useMemo(
    () => Array.from({ length: 108 }, (_, id) => cardById(id)).find((c) => isWild(c, level)),
    [level],
  );
  return (
    <>
      <div className="absolute left-2 top-1 flex items-center gap-1.5 whitespace-nowrap text-[0.7rem] font-bold leading-tight text-felt-ink">
        {wildCard && tight && (
          <span className="flex items-center gap-0.5 rounded bg-card px-1 text-card-red">
            {rankLabel(level)}
            <Pip card={wildCard} className="size-2.5" />
          </span>
        )}
        {wildCard && !tight && (
          <span className="block h-[1.9rem] w-[1.4rem]">
            <CardFace card={wildCard} wild corner={11} upright />
          </span>
        )}
        <span>{t.wild}</span>
      </div>
      <dl className={`absolute right-2 top-1 m-0 flex whitespace-nowrap ${tight ? 'gap-2' : 'flex-col'} text-[0.72rem] font-bold leading-[1.15rem] text-felt-ink`}>
        {([0, 1] as const).map((team) => (
          <div key={team} className="flex justify-between gap-1.5">
            <dt>{team === 0 ? t.us : t.them}</dt>
            <dd
              className={`m-0 min-w-5 rounded text-center ${match.declarer === team ? 'bg-gold text-card-ink' : 'bg-felt-deep'}`}
            >
              {rankLabel(match.levels[team])}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
