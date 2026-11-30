import { useLiveQuery } from 'dexie-react-hooks';
import { NavLink } from 'react-router-dom';
import { Settings as SettingsIcon } from 'lucide-react';
import { db, bikeDisplayName, bikeOwnedSince } from '../db';
import { useBike } from '../hooks/useBike';
import { DonutChart } from '../components/DonutChart';
import { GoldBorderCard } from '../components/GoldBorderCard';
import { CurrencyFormatter } from '../utils/currencyFormatter';

export function Dashboard() {
  const accessories = useLiveQuery(() => db.accessories.toArray(), []) || [];
  const fuelLogs = useLiveQuery(() => db.fuelLogs.toArray(), []) || [];
  const fuelTotal = fuelLogs.reduce((acc, log) => acc + log.totalAmount, 0);
  const modsTotal = accessories.filter(a => a.category !== 'SERVICE').reduce((acc, a) => acc + a.amount, 0);
  const serviceTotal = accessories.filter(a => a.category === 'SERVICE').reduce((acc, a) => acc + a.amount, 0);
  const accessoriesTotal = modsTotal + serviceTotal;
  const bike = useBike();
  const bikeCost = bike?.purchasePrice ?? 0;
  const totalSpent = fuelTotal + accessoriesTotal + bikeCost;

  const chartSegments = [
    { label: 'Bike', value: bikeCost, color: '#FF6B6B' }, // secondary-accent
    { label: 'Fuel', value: fuelTotal, color: '#E8A020' }, // gold-accent
    { label: 'Accessories', value: modsTotal, color: '#2EC4B6' }, // tertiary-accent
    { label: 'Service', value: serviceTotal, color: '#4361EE' }, // blue accent
  ].filter(s => s.value > 0);

  const recentEfficiencies = fuelLogs
    .filter(l => l.efficiency)
    .sort((a, b) => a.date - b.date)
    .slice(-5)
    .map(l => l.efficiency!);


  const avgEffValue = recentEfficiencies.length 
    ? (recentEfficiencies.reduce((acc, val) => acc + val, 0) / recentEfficiencies.length).toFixed(1)
    : (bike?.expectedMileage ? bike.expectedMileage.toFixed(1) : '—');

  const bikeColor = bike?.color ?? '#F2F4F7';
  const subtitle = bike
    ? [bike.nickname ? `${bike.make} ${bike.model}` : null, bikeOwnedSince(bike)].filter(Boolean).join(' · ')
    : '';

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      
      {/* Hero Section with Bike */}
      <div className="hero-card">
        {/* Background glow */}
        <div style={{
          position: 'absolute',
          top: '-50%', left: '-20%',
          width: '300px', height: '300px',
          background: bikeColor,
          opacity: 0.22,
          filter: 'blur(80px)', borderRadius: '50%'
        }} />
        
        {/* right padding keeps long bike names clear of the settings button on phones */}
        <div className="hero-content hero-title-area">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <span aria-hidden style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: bikeColor, border: '2px solid rgba(255,255,255,0.6)', flexShrink: 0 }} />
            <h1 style={{ fontSize: 'clamp(24px, 7vw, 32px)', fontWeight: 700, color: 'var(--feature-text)', margin: 0, lineHeight: 1.15, overflowWrap: 'anywhere' }}>
              {bike ? bikeDisplayName(bike) : ''}
            </h1>
          </div>
          {subtitle && (
            <p style={{ margin: '6px 0 0 26px', fontSize: '14px', color: 'var(--feature-muted)' }}>{subtitle}</p>
          )}
        </div>

        {/* Settings shortcut (phones; desktop has it in the sidebar) */}
        <NavLink to="/settings" className="mobile-only" aria-label="Settings" style={{
          position: 'absolute', top: '16px', right: '16px', zIndex: 20,
          width: '40px', height: '40px', borderRadius: '50%',
          background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.18)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--feature-text)',
        }}>
          <SettingsIcon size={20} />
        </NavLink>

        {/* Abstract Background Doodles */}
        <div style={{ position: 'absolute', right: '5%', top: '10%', opacity: 0.1, zIndex: 1 }}>
          <svg width="200" height="200" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className="bike-float">
            <path d="M10 100 Q 50 10, 100 100 T 190 100" stroke="var(--gold-accent)" strokeWidth="8" strokeLinecap="round" fill="none" />
            <circle cx="160" cy="40" r="20" stroke="var(--feature-text)" strokeWidth="6" fill="none" />
            <rect x="30" y="140" width="40" height="40" rx="10" stroke="var(--gold-accent)" strokeWidth="6" fill="none" transform="rotate(15 50 160)" />
            <path d="M140 160 L160 140 L180 160" stroke="var(--feature-text)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle cx="50" cy="60" r="4" fill="var(--feature-text)" />
            <circle cx="120" cy="150" r="6" fill="var(--gold-accent)" />
          </svg>
        </div>
      </div>

      {/* Quick Stats Grid */}
      <div className="animate-in-delayed" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        <GoldBorderCard title="Total Spent" value={CurrencyFormatter.formatNumber(totalSpent)} prefix={CurrencyFormatter.symbol()} />
        <GoldBorderCard title="Avg Efficiency" value={avgEffValue} unit="km/L" />
      </div>

      <div className="animate-in-delayed" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '24px' }}>
        {/* Spending Chart */}
        <div className="card" style={{ padding: '0' }}>
          <div style={{ padding: '24px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '24px', color: 'var(--text-primary)' }}>Spending Breakdown</h2>
            {chartSegments.length > 0 ? (
              <DonutChart segments={chartSegments} totalLabel="Total Spent" />
            ) : (
              <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', padding: '40px 0', fontSize: '14px' }}>No data yet</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
