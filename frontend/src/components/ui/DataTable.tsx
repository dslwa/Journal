import { useMemo, useState, type ReactNode } from 'react';

export interface Column<T> {
  id: string;
  label: string;
  numeric?: boolean;
  /** Extra classes for the header and cells, e.g. to hide the column on narrow screens. */
  className?: string;
  /** Makes the column sortable. */
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Column sorted first, descending. */
  defaultSort: string;
  onRowClick?: (row: T) => void;
  emptyText?: string;
  /** Fill the parent and scroll inside it, keeping the header visible. */
  fill?: boolean;
}

export default function DataTable<T>({ columns, rows, rowKey, defaultSort, onRowClick, emptyText, fill = false }: Props<T>) {
  const [sort, setSort] = useState({ id: defaultSort, desc: true });

  const sorted = useMemo(() => {
    const value = columns.find(c => c.id === sort.id)?.sortValue;
    if (!value) return rows;
    const direction = sort.desc ? -1 : 1;
    return [...rows].sort((a, b) => {
      const x = value(a), y = value(b);
      return x === y ? 0 : (x < y ? -1 : 1) * direction;
    });
  }, [columns, rows, sort]);

  const edge = fill ? 'first:pl-4 last:pr-4' : 'first:pl-0 last:pr-0';

  const toggle = (column: Column<T>) =>
    setSort(s => ({ id: column.id, desc: s.id === column.id ? !s.desc : Boolean(column.numeric) }));

  return (
    <div className={fill ? 'h-full overflow-auto' : 'overflow-x-auto'}>
      <table className="w-full text-[13px]">
        <thead>
          <tr className={fill ? 'sticky top-0 bg-surface shadow-[inset_0_-1px_0_var(--color-border-light)]' : 'border-b border-border-light'}>
            {columns.map(column => {
              const active = column.id === sort.id;
              return (
                <th
                  key={column.id}
                  className={`px-2.5 py-2 ${edge} font-medium text-slate-400 whitespace-nowrap ${column.numeric ? 'text-right' : 'text-left'} ${column.className ?? ''}`}
                  aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : undefined}
                >
                  {column.sortValue ? (
                    <button className="hover:text-slate-100" onClick={() => toggle(column)}>
                      {column.label}{active && (sort.desc ? ' ↓' : ' ↑')}
                    </button>
                  ) : column.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-primary">
          {sorted.map(row => (
            <tr
              key={rowKey(row)}
              className={onRowClick ? 'cursor-pointer hover:bg-surface-secondary' : undefined}
              onClick={onRowClick && (() => onRowClick(row))}
            >
              {columns.map(column => (
                <td
                  key={column.id}
                  className={`px-2.5 py-1.5 ${edge} text-slate-300 whitespace-nowrap ${column.numeric ? 'text-right font-mono' : ''} ${column.className ?? ''}`}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && emptyText && <p className="py-12 text-center text-slate-400">{emptyText}</p>}
    </div>
  );
}
