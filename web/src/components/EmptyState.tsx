import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Friendly first-run message for an empty list, with an optional call to action. */
export function EmptyState({ icon: Icon, title, subtitle, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="empty-state animate-in">
      <div className="empty-icon-wrap">
        <Icon size={36} color="var(--gold-accent)" strokeWidth={1.75} />
      </div>
      <h3 style={{ fontSize: '19px', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' }}>{title}</h3>
      <p style={{ fontSize: '14px', color: 'var(--text-secondary)', maxWidth: '300px', lineHeight: 1.5 }}>{subtitle}</p>
      {actionLabel && onAction && (
        <button className="btn-primary" onClick={onAction} style={{ marginTop: '20px', padding: '12px 24px' }}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
