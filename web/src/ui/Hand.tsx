import { type PointerEvent, useRef } from 'react';
import { isWild } from '../game/cards';
import type { Column } from './columns';
import { cardAt, type TableLayout } from './layout';
import { CardFace, cardName } from './PlayingCard';
import type { Text } from './text';

interface Props {
  columns: readonly Column[];
  layout: TableLayout;
  level: number;
  selected: ReadonlySet<number>;
  /** Cards that may be picked, or null for all. */
  allowed: ReadonlySet<number> | null;
  /** In the sets view one tap picks a whole set. */
  wholeGroups: boolean;
  t: Text;
  onChange: (next: ReadonlySet<number>) => void;
}

/** Your cards in columns. Tap to pick, or slide a finger over several. */
export function Hand({ columns, layout, level, selected, allowed, wholeGroups, t, onChange }: Props) {
  // The drag in progress: whether it picks or drops cards, and the picks so far.
  const drag = useRef<{ pick: boolean; from: number; moved: boolean; now: Set<number> } | null>(
    null,
  );
  const stacks = columns.map((c) => c.cards.length);

  const groupOf = (column: number): number[] =>
    columns
      .filter((c) => c.group === columns[column]?.group)
      .flatMap((c) => c.cards.map((x) => x.id));

  const toggled = (column: number, id: number): Set<number> => {
    const ids = wholeGroups && !allowed ? groupOf(column) : [id];
    const next = new Set(selected);
    const pick = !ids.every((x) => selected.has(x));
    for (const x of ids) {
      if (pick) next.add(x);
      else next.delete(x);
    }
    return next;
  };

  const hit = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    // The layout counts from the top of the table, this element from the top of the hand.
    const at = cardAt(layout, stacks, e.clientX - box.left, e.clientY - box.top + layout.hand.y);
    const card = at && columns[at.column]?.cards[at.index];
    return at && card && (!allowed || allowed.has(card.id)) ? { column: at.column, card } : null;
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const h = hit(e);
    if (!h) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const now = toggled(h.column, h.card.id);
    drag.current = { pick: now.has(h.card.id), from: h.card.id, moved: false, now };
    onChange(now);
  };

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || allowed) return;
    const h = hit(e);
    if (!h || h.card.id === d.from) return;
    if (!d.moved) {
      d.moved = true;
      // Sliding works card by card, also where a tap would pick a whole set.
      if (wholeGroups) {
        d.now = new Set(selected);
        if (d.pick) {
          for (const c of columns) for (const x of c.cards) d.now.delete(x.id);
          d.now.add(d.from);
        }
      }
    }
    if (d.now.has(h.card.id) === d.pick) return;
    const next = new Set(d.now);
    if (d.pick) next.add(h.card.id);
    else next.delete(h.card.id);
    d.now = next;
    onChange(next);
  };

  const end = () => {
    drag.current = null;
  };

  return (
    <div
      role="group"
      aria-label={t.yourHand}
      data-hand
      className="relative size-full touch-none"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {columns.map((col, c) => {
        const at = layout.columns[c];
        if (!at) return null;
        return col.cards.map((card, i) => {
          const on = selected.has(card.id);
          const last = i === col.cards.length - 1;
          return (
            <button
              key={card.id}
              type="button"
              data-card={card.id}
              aria-pressed={on}
              aria-label={cardName(card, t)}
              disabled={allowed !== null && !allowed.has(card.id)}
              // Pointer presses are handled above; this is for keyboards and screen readers.
              onClick={(e) => {
                if (e.detail === 0) onChange(toggled(c, card.id));
              }}
              className="absolute block cursor-pointer rounded-md border-0 bg-transparent p-0 focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-gold disabled:brightness-60"
              // Dynamic: the layout places every card.
              style={{
                left: at.x,
                top: at.y - layout.hand.y + i * layout.strip,
                width: layout.cw,
                height: last ? layout.ch : layout.strip,
              }}
            >
              {/* Dynamic: the face keeps its full height behind the next card. */}
              <span className="absolute inset-x-0 top-0 block" style={{ height: layout.ch }}>
                <CardFace
                  card={card}
                  wild={isWild(card, level)}
                  corner={Math.min(layout.cw * 0.46, layout.strip * 1.02, 26)}
                />
                {on && (
                  <span className="absolute inset-0 rounded-[12%/9%] bg-pick/30 ring-3 ring-inset ring-pick" />
                )}
              </span>
            </button>
          );
        });
      })}
    </div>
  );
}
