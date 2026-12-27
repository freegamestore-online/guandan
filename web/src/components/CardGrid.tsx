import type { ReactNode } from "react";

interface Props {
  columns: number;
  children: ReactNode;
}

export function CardGrid({ columns, children }: Props) {
  const layout = columns === 6 ? "grid-cols-6" : "grid-cols-4";
  return (
    <div
      role="group"
      aria-label="Memory cards"
      className={`grid min-h-0 w-full flex-1 auto-rows-fr gap-1.5 sm:gap-3 ${layout}`}
    >
      {children}
    </div>
  );
}
