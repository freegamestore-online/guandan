import type { ReactNode } from "react";

interface Props {
  label: string;
  faceUp: boolean;
  matched: boolean;
  front: ReactNode;
  back?: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

export function Card({ label, faceUp, matched, front, back, onClick, disabled }: Props) {
  const state = matched ? "matched" : faceUp ? "face-up" : "face-down";
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={faceUp || matched}
      data-state={state}
      onClick={onClick}
      disabled={disabled}
      className={`relative min-h-0 min-w-0 rounded-xl border-0 bg-transparent p-0 outline-offset-2 [perspective:1000px] focus-visible:outline-2 focus-visible:outline-accent ${disabled ? "cursor-default" : "cursor-pointer hover:brightness-95"}`}
    >
      <div
        data-card-inner
        aria-hidden="true"
        className={`relative h-full w-full rounded-xl transition-transform duration-300 [transform-style:preserve-3d] motion-reduce:transition-none ${faceUp || matched ? "[transform:rotateY(180deg)]" : "[transform:rotateY(0deg)]"} ${matched ? "opacity-80 ring-2 ring-success" : ""}`}
      >
        {/* Back face */}
        <div
          data-face="back"
          className="absolute inset-0 flex items-center justify-center rounded-xl border border-accent/40 bg-accent/10 text-accent [backface-visibility:hidden]"
        >
          {back ?? <span className="text-[clamp(1.25rem,5vmin,3rem)]">◆</span>}
        </div>
        {/* Front face */}
        <div
          data-face="front"
          className={`absolute inset-0 flex items-center justify-center rounded-xl border text-[clamp(1.25rem,5vmin,3rem)] [backface-visibility:hidden] [transform:rotateY(180deg)] ${matched ? "border-success bg-success/10" : "border-line bg-panel"}`}
        >
          {front}
          {matched && (
            <span className="absolute right-1 top-0.5 text-xs font-bold text-success">✓</span>
          )}
        </div>
      </div>
    </button>
  );
}
