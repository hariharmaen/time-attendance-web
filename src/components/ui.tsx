import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { AlertCircle, Search } from 'lucide-react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'filter';
  children: ReactNode;
};
export function Button({ variant = 'secondary', className = '', children, ...props }: ButtonProps) {
  const styles = { primary: 'primary-btn', secondary: 'secondary-btn', filter: 'filter-button' };
  return <button className={`${styles[variant]} ${className}`.trim()} {...props}>{children}</button>;
}

export function SearchField({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="table-search"><Search size={16} aria-hidden="true" />
    <span className="sr-only">{label}</span><input {...props} aria-label={label}/>
  </label>;
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return <div className="empty-state" role="status"><AlertCircle size={18} aria-hidden="true"/>
    <strong>{title}</strong>{description && <span>{description}</span>}
  </div>;
}

export function StatusBadge({ status }: { status: 'Present' | 'Late' | 'Incomplete' }) {
  return <span className={`status ${status.toLowerCase()}`}><i aria-hidden="true"/>{status}</span>;
}
