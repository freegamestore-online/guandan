import { cardById, isWild, rankLabel } from '../game/cards';
import { type HandResult, type MatchState, teamOf } from '../game/match';
import { CardFace } from './PlayingCard';
import { Sheet, SheetButton } from './Sheet';
import type { Text } from './text';

function MiniCard({ id, level }: { id: number; level: number }) {
  const card = cardById(id);
  return (
    <span className="block h-14 w-10 shrink-0 [@media(max-height:420px)]:h-10 [@media(max-height:420px)]:w-7">
      <CardFace card={card} wild={isWild(card, level)} corner={17} upright />
    </span>
  );
}

/** Before the first play: who paid whom, what came back, and who leads. */
export function TributeSheet({
  match,
  t,
  onStart,
}: {
  match: MatchState;
  t: Text;
  onStart: () => void;
}) {
  const name = (s: number) => t.names[s] ?? '';
  return (
    <Sheet label={t.tribute}>
      <h2 className="m-0 font-display text-xl font-extrabold">
        {match.tributeCancelled ? t.noTribute : t.tribute}
      </h2>
      {match.tributeCancelled && <p className="m-0 text-[0.9rem] text-muted">{t.noTributeWhy}</p>}
      {match.tributes.map((x) => (
        <div
          key={x.from}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-paper p-2.5 [@media(max-height:420px)]:py-1"
        >
          <span className="text-left text-[0.88rem] font-bold">{t.paid(name(x.from), name(x.to))}</span>
          <span className="flex items-center gap-2 text-[0.72rem] text-muted">
            <MiniCard id={x.card} level={match.level} />
            {t.back}
            {x.back !== undefined && <MiniCard id={x.back} level={match.level} />}
          </span>
        </div>
      ))}
      <p className="m-0 text-[0.9rem]">
        {t.playing(rankLabel(match.level))}. {t.leads(name(match.turn))}
      </p>
      <SheetButton onClick={onStart}>{t.start}</SheetButton>
    </Sheet>
  );
}

function Climb({ label, from, to }: { label: string; from: number; to: number }) {
  return (
    <div className="flex-1 rounded-xl border border-line bg-paper py-1.5">
      <div className="text-[0.72rem] font-bold text-muted">{label}</div>
      <div className="font-display text-xl font-extrabold">
        {from === to ? rankLabel(to) : `${rankLabel(from)} → ${rankLabel(to)}`}
      </div>
    </div>
  );
}

/** After a hand: finishing order and the new levels. */
export function HandSheet({
  match,
  result,
  t,
  onNext,
}: {
  match: MatchState;
  result: HandResult;
  t: Text;
  onNext: () => void;
}) {
  const won = result.winner === 0;
  const climbed = result.after[result.winner] - result.before[result.winner];
  const miss = result.aceMiss;
  return (
    <Sheet label={t.hand(match.handNo)}>
      <h2 className={`m-0 font-display text-xl font-extrabold ${won ? 'text-accent-ink' : ''}`}>
        {won ? t.handWon : t.handLost}
        {climbed > 0 && `, ${t.up(climbed)}`}
      </h2>
      <ol className="m-0 grid w-full list-none grid-cols-2 gap-1.5 p-0">
        {result.order.map((s, i) => (
          <li
            key={s}
            className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[0.85rem] font-bold ${teamOf(s) === 0 ? 'bg-accent-soft' : 'bg-paper'}`}
          >
            <span className="w-9 text-left text-muted">{t.place[i]}</span>
            {t.names[s]}
          </li>
        ))}
      </ol>
      <div className="flex w-full gap-1.5">
        <Climb label={t.us} from={result.before[0]} to={result.after[0]} />
        <Climb label={t.them} from={result.before[1]} to={result.after[1]} />
      </div>
      {miss !== null && (
        <p className="m-0 text-[0.85rem] text-muted">
          {result.droppedBack ? t.dropped(miss === 0) : t.aceMiss(miss === 0, match.aceMisses[miss] + 1)}
        </p>
      )}
      <SheetButton onClick={onNext}>{t.next}</SheetButton>
    </Sheet>
  );
}
