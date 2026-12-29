import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import clsx from 'clsx';
import { LoaderCircle } from 'lucide-react';

export function Button({ className, variant = 'primary', loading, children, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; loading?: boolean }) {
  return <button className={clsx('btn', `btn-${variant}`, className)} disabled={disabled || loading} {...props}>
    {loading && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}{children}
  </button>;
}

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx('card', className)} {...props}>{children}</div>;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return <label className="field"><span className="field-label">{label}</span>{children}{error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}</label>;
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx('input', props.className)} />;
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{description && <p className="page-description">{description}</p>}</div>{action && <div className="page-heading-action">{action}</div>}</div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-state-icon">✦</div><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <div className="spinner-wrap" role="status"><LoaderCircle className="h-6 w-6 animate-spin text-brand-600" /><span>{label}</span></div>;
}

export function StatusPill({ value }: { value: string }) {
  const color = value === 'AVAILABLE' || value === 'CONFIRMED' || value === 'SUCCEEDED' || value === 'PUBLISHED' ? 'pill-green' : value === 'LOCKED' || value === 'PENDING_PAYMENT' || value === 'PENDING' || value === 'DRAFT' ? 'pill-yellow' : 'pill-red';
  return <span className={clsx('status-pill', color)}>{value.replaceAll('_', ' ')}</span>;
}
