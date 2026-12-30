import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

const MIN = 140;
const MAX = 720;
const STEP = 20;

const clamp = (height: number) => Math.min(MAX, Math.max(MIN, Math.round(height)));

interface Props {
  /** Remembers the height in this browser. */
  storageKey: string;
  label: string;
  defaultHeight: number;
  className?: string;
  children: ReactNode;
}

export default function ResizablePanel({ storageKey, label, defaultHeight, className = 'mb-6', children }: Props) {
  const [height, setHeight] = useState(() => clamp(Number(localStorage.getItem(storageKey)) || defaultHeight));
  const [drag, setDrag] = useState<{ y: number; height: number } | null>(null);

  const save = (value: number) => localStorage.setItem(storageKey, String(value));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ y: e.clientY, height });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const next = clamp(height + (e.key === 'ArrowDown' ? STEP : -STEP));
    setHeight(next);
    save(next);
  };

  return (
    <section aria-label={label} className={className}>
      <div style={{ height }}>{children}</div>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={`Resize ${label.toLowerCase()}`}
        aria-valuenow={height}
        aria-valuemin={MIN}
        aria-valuemax={MAX}
        tabIndex={0}
        title="Drag to resize"
        className="group py-2 cursor-row-resize touch-none outline-none"
        onPointerDown={onPointerDown}
        onPointerMove={e => drag && setHeight(clamp(drag.height + e.clientY - drag.y))}
        onPointerUp={() => { setDrag(null); save(height); }}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={onKeyDown}
      >
        <div className="h-px bg-border-primary group-hover:bg-slate-400 group-focus-visible:bg-slate-100" />
      </div>
    </section>
  );
}
