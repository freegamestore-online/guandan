import {
  GameAuth,
  GameResultScreen,
  GameShell,
  GameTopbar,
  StartScreen,
  useHaptics,
  useShake,
} from "@freegamestore/games";
import { useCallback, useEffect, useRef, useState } from "react";
import { Card } from "./components/Card";
import { CardGrid } from "./components/CardGrid";
import { useHighScore } from "./hooks/useHighScore";
import { useTimer } from "./hooks/useTimer";
import { animalEmojis, createPairs } from "./lib/deck";
import { formatTime } from "./lib/format";

const HOW_TO_PLAY = [
  { heading: "Flip two cards", text: "Tap a card to turn it over, then tap a second one." },
  { heading: "Find the pairs", text: "Matching cards stay face up. Others flip back." },
  { heading: "Be efficient", text: "Clear the board in as few moves and as little time as you can." },
] as const;

interface CardData {
  id: number;
  symbol: string;
  faceUp: boolean;
  matched: boolean;
}

type Difficulty = "easy" | "medium" | "hard";

const GRID_CONFIG: Record<Difficulty, { cols: number; rows: number }> = {
  easy: { cols: 4, rows: 3 },
  medium: { cols: 4, rows: 4 },
  hard: { cols: 6, rows: 4 },
};

function createDeck(difficulty: Difficulty): CardData[] {
  const { cols, rows } = GRID_CONFIG[difficulty];
  const pairCount = (cols * rows) / 2;
  const symbols = createPairs(animalEmojis, pairCount);
  return symbols.map((symbol, i) => ({
    id: i,
    symbol,
    faceUp: false,
    matched: false,
  }));
}

export default function App() {
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [cards, setCards] = useState<CardData[]>(() => createDeck(difficulty));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [won, setWon] = useState(false);
  const [started, setStarted] = useState(false);
  const [phase, setPhase] = useState<"start" | "play">("start");
  const areaRef = useRef<HTMLDivElement>(null);
  const shake = useShake(areaRef);
  const haptics = useHaptics();
  const { seconds, start, stop, reset } = useTimer();
  const { best, submit } = useHighScore(difficulty);
  const [isNewBest, setIsNewBest] = useState(false);

  const { cols } = GRID_CONFIG[difficulty];

  const resetGame = useCallback(
    (diff: Difficulty) => {
      setDifficulty(diff);
      setCards(createDeck(diff));
      setFlipped([]);
      setMoves(0);
      setWon(false);
      setStarted(false);
      setIsNewBest(false);
      reset();
    },
    [reset],
  );

  // Check for win
  useEffect(() => {
    if (!won && cards.length > 0 && cards.every((c) => c.matched)) {
      setWon(true);
      stop();
      const result = submit(moves, seconds);
      setIsNewBest(result);
    }
  }, [cards, moves, seconds, stop, submit, won]);

  // Handle match checking
  useEffect(() => {
    if (flipped.length === 2) {
      const [first, second] = flipped;
      const cardA = cards[first!];
      const cardB = cards[second!];

      const match = cardA && cardB && cardA.symbol === cardB.symbol;
      const timer = setTimeout(
        () => {
          if (match) {
            haptics.pulse(15);
            setCards((prev) =>
              prev.map((c) => (c.id === first || c.id === second ? { ...c, matched: true } : c)),
            );
          } else {
            shake();
            haptics.pulse(40);
            setCards((prev) =>
              prev.map((c) => (c.id === first || c.id === second ? { ...c, faceUp: false } : c)),
            );
          }
          setFlipped([]);
        },
        match ? 400 : 800,
      );
      // A reset/difficulty change must not apply an old pair to a new deck.
      return () => clearTimeout(timer);
    }
  }, [flipped, cards, shake, haptics]);

  const handleCardClick = (id: number) => {
    if (flipped.length >= 2) return;
    const card = cards[id];
    if (!card || card.faceUp || card.matched) return;

    if (!started) {
      setStarted(true);
      start();
    }

    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, faceUp: true } : c)));

    const newFlipped = [...flipped, id];
    setFlipped(newFlipped);

    if (newFlipped.length === 2) {
      setMoves((m) => m + 1);
    }
  };

  if (phase === "start") {
    return (
      <GameShell topbar={<GameTopbar title="Memory Match" showScore={false} />}>
        <GameAuth />
        <StartScreen
          title="Memory Match"
          tagline="Find every matching pair."
          howToPlay={HOW_TO_PLAY}
          onPlay={() => setPhase("play")}
        />
      </GameShell>
    );
  }

  return (
    <GameShell
      topbar={
        <GameTopbar
          title="Memory Match"
          showScore={false}
          stats={[
            { label: "Moves", value: moves },
            { label: "Time", value: formatTime(seconds) },
          ]}
        />
      }
    >
      <div ref={areaRef} className="relative mx-auto flex h-full w-full max-w-5xl flex-col gap-2 p-2 sm:gap-3 sm:p-4">
        <h1 className="sr-only">Memory Match</h1>
        {/* Difficulty selector */}
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
          <div role="group" aria-label="Difficulty" className="flex min-w-0 flex-1 gap-2">
            {(["easy", "medium", "hard"] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                aria-label={`${d === "easy" ? "Easy, 4 by 3" : d === "medium" ? "Medium, 4 by 4" : "Hard, 6 by 4"}`}
                aria-pressed={d === difficulty}
                className={`min-h-11 min-w-0 flex-1 rounded-xl border px-2 py-2 text-xs font-semibold outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent sm:text-sm ${d === difficulty ? "border-accent bg-accent text-white" : "border-line bg-panel text-ink hover:border-accent"}`}
                onClick={() => resetGame(d)}
              >
                {d === "easy" ? "Easy · 4×3" : d === "medium" ? "Medium · 4×4" : "Hard · 6×4"}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => resetGame(difficulty)}
            className="min-h-11 shrink-0 rounded-xl border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink outline-offset-2 hover:border-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            New game
          </button>
        </div>

        {/* Best score */}
        <div className="flex shrink-0 flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted">
          <p role="status">
            Pairs: {cards.filter((card) => card.matched).length / 2} / {cards.length / 2}
          </p>
          {best && (
            <p>
              Best: {best.moves} moves in {formatTime(best.seconds)}
            </p>
          )}
        </div>

        {/* Card grid */}
        <CardGrid columns={cols}>
          {cards.map((card) => (
            <Card
              key={card.id}
              label={`Card ${card.id + 1}, ${card.matched ? "matched" : card.faceUp ? card.symbol : "face down"}`}
              faceUp={card.faceUp}
              matched={card.matched}
              front={<span>{card.symbol}</span>}
              onClick={() => handleCardClick(card.id)}
              disabled={card.faceUp || card.matched || flipped.length >= 2}
            />
          ))}
        </CardGrid>

        {won && (
          <GameResultScreen
            tone="win"
            title="You win!"
            message="Every pair found."
            stats={[
              { label: "Moves", value: String(moves) },
              { label: "Time", value: formatTime(seconds) },
            ]}
            badge={isNewBest ? "New best score!" : undefined}
            action={{ label: "Play again", onClick: () => resetGame(difficulty) }}
          />
        )}
      </div>
    </GameShell>
  );
}
