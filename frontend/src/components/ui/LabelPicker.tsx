import { useState } from 'react';
import { splitLabels } from '@/utils/labels';

interface Props {
  /** Comma-separated */
  value: string | null;
  options: string[];
  placeholder: string;
  onChange: (value: string | null) => void;
}

export default function LabelPicker({ value, options, placeholder, onChange }: Props) {
  const [text, setText] = useState('');
  const selected = splitLabels(value);
  const all = [...new Set([...options, ...selected])];

  const update = (labels: string[]) => onChange(labels.join(', ') || null);
  const add = () => {
    if (text.trim()) update(splitLabels([...selected, text].join(',')));
    setText('');
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {all.map(label => {
        const on = selected.includes(label);
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            className={`h-8 rounded-md border px-2.5 text-[13px] ${on
              ? 'border-slate-200 bg-slate-200 text-surface'
              : 'border-border-primary text-slate-300 hover:bg-surface-secondary'}`}
            onClick={() => update(on ? selected.filter(l => l !== label) : [...selected, label])}
          >
            {label}
          </button>
        );
      })}
      <input
        className="h-8 w-36 rounded-md border border-border-primary bg-panel px-2.5 text-[13px] text-slate-100 outline-none focus-visible:border-slate-400 placeholder:text-slate-500"
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={60}
        value={text}
        onChange={e => setText(e.target.value)}
        onBlur={add}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
      />
    </div>
  );
}
