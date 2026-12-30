import { useState } from 'react';
import type { PLPoint } from '@/utils/dashboardStats';
import { nowLocal } from '@/utils/formatters';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const navCls = 'h-7 min-w-7 px-2 rounded-md border border-border-primary text-xs text-slate-300 hover:bg-surface-secondary';

interface Props {
  days: PLPoint[];
  selected: string | null;
  onSelect: (day: string | null) => void;
  /** Days shown with a dot. When given, days without results can be selected too. */
  marked?: Set<string>;
}

export default function MonthCalendar({ days, selected, onSelect, marked }: Props) {
  const today = nowLocal().slice(0, 10);
  const latest = marked ? today : days.at(-1)?.label ?? today;
  // Follows the newest result until the user picks a month
  const [picked, setPicked] = useState<string | null>(marked ? selected : null);
  const [year, month] = (picked ?? latest).split('-').map(Number);

  const results = new Map(days.map(d => [d.label, d.pl]));
  const offset = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const count = new Date(year, month, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, i) => {
    const day = i - offset + 1;
    return day >= 1 && day <= count ? day : null;
  });

  const move = (by: number) => setPicked(nowLocal(new Date(year, month - 1 + by, 1)).slice(0, 7));

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 p-2">
        <button className={navCls} onClick={() => setPicked(today.slice(0, 7))}>Today</button>
        <h2 className="text-sm font-semibold text-slate-100">
          {new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </h2>
        <div className="flex gap-1">
          <button className={navCls} aria-label="Previous month" onClick={() => move(-1)}>‹</button>
          <button className={navCls} aria-label="Next month" onClick={() => move(1)}>›</button>
        </div>
      </div>
      <div className="grid grid-cols-7 border-b border-border-primary pb-1 text-center text-[11px] text-slate-400">
        {WEEKDAYS.map(d => <div key={d}>{d}</div>)}
      </div>
      <div className="grid flex-1 grid-cols-7 auto-rows-fr gap-px bg-border-primary">
        {cells.map((day, i) => {
          if (day == null) return <div key={i} className="bg-surface min-h-11" />;
          const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const pl = results.get(date);
          const tone = pl == null ? 'bg-panel' : pl > 0 ? 'bg-[#17352a]' : pl < 0 ? 'bg-[#3d1f20]' : 'bg-surface-secondary';
          return (
            <button
              key={i}
              disabled={pl == null && !marked}
              aria-pressed={selected === date}
              title={pl == null || marked ? undefined : 'Show trades from this day'}
              className={`relative flex min-h-11 min-w-0 flex-col items-end justify-between p-1 enabled:hover:brightness-125
                ${tone} ${selected === date ? 'outline-2 -outline-offset-2 outline-slate-200' : ''}`}
              onClick={() => onSelect(selected === date && !marked ? null : date)}
            >
              {marked?.has(date) && <span className="absolute left-1.5 top-1.5 size-1.5 rounded-full bg-slate-200" />}
              <span className={`text-[11px] ${date === today ? 'font-semibold text-slate-100 underline underline-offset-2' : 'text-slate-400'}`}>{day}</span>
              {pl != null && (
                <span className="w-full truncate text-left font-mono text-[10px] text-slate-100">{compactAmount(pl)}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function compactAmount(amount: number): string {
  const value = Math.abs(amount);
  const text = value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value.toFixed(0);
  return `${amount < 0 ? '-' : ''}${text}`;
}
