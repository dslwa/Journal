import type { ReactNode } from 'react';
import { EMOTIONS } from '@/constants';
import type { ChecklistItem } from '@/types';
import type { Review } from '@/utils/review';

const inputCls = `w-full bg-panel border border-border-primary text-slate-100 px-3 py-2 rounded-md text-sm
  outline-none focus-visible:border-slate-400 placeholder:text-slate-500`;

export default function ReviewForm({ value, onChange }: { value: Review; onChange: (value: Review) => void }) {
  const set = (patch: Partial<Review>) => onChange({ ...value, ...patch });
  const checklist = parseChecklist(value.preTradeChecklist);

  return (
    <div className="space-y-5">
      <datalist id="emotions">{EMOTIONS.map(e => <option key={e} value={e} />)}</datalist>

      <Field label="Notes">
        <textarea className={`${inputCls} min-h-24 resize-y`} value={value.notes ?? ''} onChange={e => set({ notes: e.target.value || null })} />
      </Field>

      <fieldset>
        <legend className="mb-1.5 text-[13px] text-slate-400">Checklist before entry</legend>
        {checklist.length === 0 ? (
          <p className="text-[13px] text-slate-500">Comes from the playbook. Pick one that has a checklist when editing the trade.</p>
        ) : checklist.map((item, i) => (
          <label key={i} className="flex cursor-pointer items-center gap-2.5 py-1 text-sm text-slate-200">
            <input
              type="checkbox"
              className="size-4 accent-slate-300"
              checked={item.checked}
              onChange={e => set({
                preTradeChecklist: JSON.stringify(checklist.map((x, j) => (j === i ? { ...x, checked: e.target.checked } : x))),
              })}
            />
            {item.label}
          </label>
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Emotion before">
          <input className={inputCls} list="emotions" maxLength={50} value={value.emotionBefore ?? ''} onChange={e => set({ emotionBefore: e.target.value || null })} />
        </Field>
        <Field label="Emotion after">
          <input className={inputCls} list="emotions" maxLength={50} value={value.emotionAfter ?? ''} onChange={e => set({ emotionAfter: e.target.value || null })} />
        </Field>
      </div>

      <div role="group" aria-label="Execution rating">
        <div className="mb-1.5 text-[13px] text-slate-400">Execution, 1 to 5</div>
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map(n => (
            <button
              key={n}
              type="button"
              aria-pressed={value.rating === n}
              className={`h-8 w-10 rounded-md border font-mono text-sm ${value.rating === n
                ? 'border-slate-200 bg-slate-200 text-surface'
                : 'border-border-primary text-slate-300 hover:bg-surface-secondary'}`}
              onClick={() => set({ rating: value.rating === n ? null : n })}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <Field label="Review after closing">
        <textarea className={`${inputCls} min-h-24 resize-y`} value={value.postTradeReview ?? ''} onChange={e => set({ postTradeReview: e.target.value || null })} />
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] text-slate-400">{label}</span>
      {children}
    </label>
  );
}

function parseChecklist(json: string | null | undefined): ChecklistItem[] {
  if (!json) return [];
  try {
    const items: unknown = JSON.parse(json);
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}
