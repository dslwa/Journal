interface Props {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}

/** 1 to 5; choosing the current value again clears it. */
export default function Scale({ label, value, onChange }: Props) {
  return (
    <div role="group" aria-label={label}>
      <div className="mb-1.5 text-[13px] text-slate-400">{label}</div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map(n => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            className={`h-8 w-10 rounded-md border font-mono text-sm ${value === n
              ? 'border-slate-200 bg-slate-200 text-surface'
              : 'border-border-primary text-slate-300 hover:bg-surface-secondary'}`}
            onClick={() => onChange(value === n ? null : n)}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
