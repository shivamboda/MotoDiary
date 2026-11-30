

interface GoldBorderCardProps {
  title: string;
  value: string | number;
  prefix?: string;
  unit?: string;
  subtitle?: string;
}

export function GoldBorderCard({ title, value, prefix, unit, subtitle }: GoldBorderCardProps) {
  return (
    <div className="card" style={{ 
      display: 'flex',
      flex: 1,
      minWidth: 0,
    }}>
      <div style={{
        width: '4px',
        flexShrink: 0,
        backgroundColor: 'var(--gold-accent)',
        borderRadius: '16px 0 0 16px',
      }} />
      <div style={{ padding: '0 0 0 12px', display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, justifyContent: 'center' }}>
        <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 400, textTransform: 'uppercase', letterSpacing: '0.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</span>
        <span style={{ fontSize: 'clamp(22px, 6vw, 28px)', fontWeight: 700, color: 'var(--text-primary)', marginTop: '4px', display: 'flex', alignItems: 'baseline', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {prefix && <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 400, marginRight: '2px' }}>{prefix}</span>}
          {value}
          {unit && <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 400, marginLeft: '4px' }}>{unit}</span>}
        </span>
        {subtitle && (
          <span style={{ fontSize: '12px', color: 'var(--text-tertiary)', marginTop: '4px' }}>{subtitle}</span>
        )}
      </div>
    </div>
  );
}
