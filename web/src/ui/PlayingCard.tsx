import { BLACK_JOKER, type Card, isJoker, rankLabel, RED_JOKER } from '../game/cards';
import type { Text } from './text';

const SUIT_PATH = [
  'M8 1C6 4 2 6 2 9.4a3 3 0 0 0 5 2.2C7 13 6.3 14.3 5.2 15h5.6C9.7 14.3 9 13 9 11.6a3 3 0 0 0 5-2.2C14 6 10 4 8 1Z',
  'M8 14.5C4 11 1.5 8.6 1.5 5.5A3.5 3.5 0 0 1 8 3.8a3.5 3.5 0 0 1 6.5 1.7c0 3.1-2.5 5.5-6.5 9Z',
  'M8 1a3.2 3.2 0 0 0-2.7 4.9A3.2 3.2 0 1 0 7 11c0 1.7-.7 3.2-1.8 4h5.6C9.7 14.2 9 12.7 9 11a3.2 3.2 0 1 0 1.7-5.1A3.2 3.2 0 0 0 8 1Z',
  'M8 .8 13.4 8 8 15.2 2.6 8Z',
];

const HAT =
  'M2 13h12l1-7.5-3.6 2.8L8 2.5 4.6 8.3 1 5.5 2 13Zm0 1h12v1.5H2V14ZM1 5.5a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Zm14 0a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4ZM8 2.7a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6Z';

/** Suit or joker mark, drawn so no device swaps in its own emoji. */
export function Pip({ card, className }: { card: Card; className: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
      <path d={isJoker(card) ? HAT : SUIT_PATH[card.suit]} />
    </svg>
  );
}

export const cardColor = (c: Card): string =>
  c.rank === RED_JOKER || c.suit === 1 || c.suit === 3 ? 'text-card-red' : 'text-card-ink';

export function cardName(c: Card, t: Text): string {
  if (c.rank === RED_JOKER) return t.redJoker;
  if (c.rank === BLACK_JOKER) return t.blackJoker;
  return t.of(rankLabel(c.rank), t.suits[c.suit] ?? '');
}

/** The face of a card. The corner mark fits the strip that shows when cards overlap. */
export function CardFace({
  card,
  wild,
  corner,
  upright,
}: {
  card: Card;
  wild: boolean;
  /** Height of the corner mark in pixels. */
  corner: number;
  /** Rank above suit, for cards that overlap sideways. */
  upright?: boolean;
}) {
  return (
    <span
      className={`relative block size-full overflow-hidden rounded-[12%/9%] shadow-[0_1px_2px_rgb(0_0_0/0.35)] ring-1 ring-inset ring-card-edge ${wild ? 'bg-card-wild' : 'bg-card'} ${cardColor(card)}`}
    >
      <span
        // Dynamic: the corner scales with the card.
        style={{ fontSize: corner }}
        className={`absolute left-[8%] top-0 flex items-center gap-[0.08em] font-extrabold leading-none tracking-tighter ${upright ? 'flex-col pt-[0.12em]' : 'h-[1.15em]'}`}
      >
        {isJoker(card) ? (
          <Pip card={card} className="size-[1em]" />
        ) : (
          <>
            <span>{rankLabel(card.rank)}</span>
            <Pip card={card} className="size-[0.72em]" />
          </>
        )}
      </span>
      <Pip card={card} className="absolute bottom-[7%] right-[9%] w-[46%]" />
      {wild && (
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="absolute bottom-[8%] left-[6%] w-[26%] fill-gold"
        >
          <path d="m8 .8 2.2 4.7 5.1.6-3.8 3.5 1 5.1L8 12.2l-4.5 2.5 1-5.1L.7 6.1l5.1-.6Z" />
        </svg>
      )}
    </span>
  );
}
