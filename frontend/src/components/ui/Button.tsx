import type { ButtonHTMLAttributes } from 'react';

const VARIANTS = {
  primary: 'bg-brand text-white hover:bg-brand-hover',
  ghost: 'text-slate-400 hover:text-slate-100',
} as const;

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
}

export default function Button({ variant = 'primary', className = '', type = 'button', ...props }: Props) {
  return (
    <button
      type={type}
      className={`px-3.5 py-2 rounded-md text-sm font-medium transition-colors outline-none
        focus-visible:ring-2 focus-visible:ring-brand-hover disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
