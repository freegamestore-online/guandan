import { type ReactNode, useEffect, useRef } from 'react';

/** A window over the table that fits short screens by scrolling inside itself. */
export function Sheet({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  useEffect(() => {
    if (!onClose) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[700] flex animate-fgs-fade items-center justify-center bg-black/55 p-3 motion-reduce:animate-none">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="flex max-h-full w-full max-w-[22rem] flex-col items-center gap-3 [@media(max-height:420px)]:max-w-[30rem] [@media(max-height:420px)]:gap-1.5 [@media(max-height:420px)]:px-4 [@media(max-height:420px)]:py-2 overflow-y-auto rounded-2xl border border-line bg-panel p-4 text-center text-ink outline-none"
      >
        {children}
      </div>
    </div>
  );
}

export function SheetButton({
  quiet,
  onClick,
  children,
}: {
  quiet?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-12 w-full shrink-0 [@media(max-height:420px)]:h-11 cursor-pointer rounded-xl border-0 text-[0.95rem] font-bold focus-visible:outline-3 focus-visible:outline-gold ${quiet ? 'bg-transparent text-muted' : 'bg-accent text-white'}`}
    >
      {children}
    </button>
  );
}
