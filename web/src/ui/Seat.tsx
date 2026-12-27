import type { ReactNode } from 'react';
import { isWild } from '../game/cards';
import { type Combo, displayOrder } from '../game/combos';
import type { Seat, SeatPlay } from '../game/match';
import { type Box, fanStep } from './layout';
import { CardFace, cardName } from './PlayingCard';
import type { Text } from './text';

export function At({
  box,
  className,
  children,
}: {
  box: Box;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`absolute ${className ?? ''}`}
      // Dynamic: the layout places every part of the table.
      style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
    >
      {children}
    </div>
  );
}

const FACE = ['bg-accent', 'bg-[#b4532a]', 'bg-[#5b4bb7]', 'bg-[#a63d6f]'] as const;

/** A player's name, whose turn it is, and how many cards are left once that is public. */
export function SeatChip({
  seat,
  active,
  left,
  place,
  t,
}: {
  seat: Seat;
  active: boolean;
  left: number;
  /** Finishing place, or -1 while still playing. */
  place: number;
  t: Text;
}) {
  const name = t.names[seat] ?? '';
  return (
    <div
      data-seat={seat}
      data-active={active}
      className={`flex h-7 w-max max-w-full items-center gap-1.5 whitespace-nowrap rounded-full bg-felt-deep pr-2.5 text-[0.8rem] font-bold text-felt-ink ${active ? 'ring-2 ring-gold' : ''}`}
    >
      <span
        aria-hidden="true"
        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-[0.8rem] font-extrabold text-white ${FACE[seat]}`}
      >
        {name.charAt(name.length === 2 ? 1 : 0)}
      </span>
      <span className="truncate">{name}</span>
      {place >= 0 ? (
        <span className="shrink-0 rounded-full bg-gold px-1.5 text-[0.7rem] text-card-ink">
          {t.place[place]}
        </span>
      ) : (
        left <= 10 && (
          <span className="shrink-0 rounded-full bg-card px-1.5 text-[0.7rem] text-card-red">
            {t.cards(left)}
          </span>
        )
      )}
    </div>
  );
}

/** What a seat did in this trick: the cards it played, or a pass. */
export function PlayView({
  play,
  level,
  pw,
  ph,
  room,
  t,
}: {
  play: SeatPlay | null;
  level: number;
  pw: number;
  ph: number;
  room: number;
  t: Text;
}) {
  if (!play) return null;
  if (play.kind === 'pass') {
    return (
      <span className="rounded-full bg-felt-deep/70 px-3 py-1 text-[0.8rem] font-bold text-felt-ink">
        {t.pass}
      </span>
    );
  }
  return <Fan combo={play.combo} level={level} pw={pw} ph={ph} room={room} t={t} />;
}

export function Fan({
  combo,
  level,
  pw,
  ph,
  room,
  t,
}: {
  combo: Combo;
  level: number;
  pw: number;
  ph: number;
  room: number;
  t: Text;
}) {
  const cards = displayOrder(combo, level);
  const step = fanStep(cards.length, pw, room);
  return (
    <div
      role="img"
      aria-label={`${t.types[combo.type]}: ${cards.map((c) => cardName(c, t)).join(', ')}`}
      className="relative shrink-0 animate-land motion-reduce:animate-none"
      // Dynamic: the row is as wide as its cards need.
      style={{ width: pw + step * (cards.length - 1), height: ph }}
    >
      {cards.map((c, i) => (
        <span
          key={c.id}
          className="absolute inset-y-0 block"
          // Dynamic: each card sits one step along.
          style={{ left: i * step, width: pw }}
        >
          <CardFace card={c} wild={isWild(c, level)} corner={Math.min(pw * 0.44, 24)} upright />
        </span>
      ))}
    </div>
  );
}
