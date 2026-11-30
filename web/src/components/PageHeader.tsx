import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Settings } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Extra buttons shown to the left of the settings button. */
  actions?: ReactNode;
  /** Hide the settings shortcut (e.g. on the Settings page itself). */
  hideSettings?: boolean;
}

/** One header style for every page, with a settings shortcut on phones. */
export function PageHeader({ title, subtitle, actions, hideSettings }: PageHeaderProps) {
  return (
    <header className="app-header">
      <div style={{ minWidth: 0 }}>
        <h1>{title}</h1>
        {subtitle && <div className="app-header-sub">{subtitle}</div>}
      </div>
      <div className="app-header-actions">
        {actions}
        {!hideSettings && (
          <NavLink to="/settings" className="icon-btn mobile-only" aria-label="Settings">
            <Settings size={20} />
          </NavLink>
        )}
      </div>
    </header>
  );
}
