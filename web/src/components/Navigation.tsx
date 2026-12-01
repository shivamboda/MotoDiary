import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, Wrench, Fuel, Image as ImageIcon, Bike, Settings } from 'lucide-react';

export function Navigation() {
  const location = useLocation();
  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/accessories', label: 'Expenses', icon: Wrench },
    { to: '/fuel', label: 'Fuel log', icon: Fuel },
    { to: '/gallery', label: 'Gallery', icon: ImageIcon },
    { to: '/rides', label: 'Rides', icon: Bike },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const isItemActive = (to: string) => 
    location.pathname === to || (to !== '/' && location.pathname.startsWith(to));

  return (
    <>
      {/* Mobile Bottom Navigation */}
      <nav style={{
        position: 'fixed',
        bottom: 'calc(20px + var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))', left: '16px', right: '16px',
        backgroundColor: 'var(--surface-glass)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid var(--border-glass)',
        borderRadius: '100px',
        display: 'flex',
        justifyContent: 'space-around',
        padding: '12px 10px',
        boxShadow: 'var(--shadow-lg)',
        zIndex: 50,
      }} className="mobile-nav">
        {navItems.slice(0, 5).map(item => {
          const isActive = isItemActive(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 1,
                color: isActive ? 'var(--gold-accent)' : 'var(--text-secondary)',
                transition: 'color 0.2s, transform 0.2s',
                transform: isActive ? 'scale(1.05)' : 'scale(1)',
                gap: '4px',
                position: 'relative',
              }}
            >
              {isActive && (
                <div style={{
                  position: 'absolute',
                  top: '-8px',
                  width: '32px',
                  height: '3px',
                  backgroundColor: 'var(--gold-accent)',
                  borderRadius: '1.5px',
                }} />
              )}
              <item.icon size={22} />
              <span style={{ fontSize: '10px', fontWeight: isActive ? 600 : 400 }}>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>


      {/* Desktop Sidebar */}
      <nav className="desktop-sidebar" style={{
        width: '260px',
        backgroundColor: 'var(--surface-glass)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderRight: '1px solid var(--border-glass)',
        padding: '32px 20px',
        display: 'none',
        flexDirection: 'column',
        gap: '12px',
        position: 'fixed',
        top: 0, bottom: 0, left: 0,
        boxShadow: 'var(--shadow-sm)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '0 12px', marginBottom: '32px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '52px', height: '52px', backgroundColor: 'transparent', overflow: 'hidden' }}>
            <img src="/logo.png" alt="Moto Diary logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--graphite-dark)', letterSpacing: '-0.02em' }}>Moto Diary</h1>
            <span style={{ fontSize: '12px', color: 'var(--gold-accent)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Bike Tracker</span>
          </div>
        </div>
        {navItems.map(item => {
          const isActive = isItemActive(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                padding: '14px 16px',
                borderRadius: '12px',
                backgroundColor: isActive ? 'var(--gold-accent-light)' : 'transparent',
                color: isActive ? 'var(--gold-accent)' : 'var(--text-secondary)',
                fontWeight: isActive ? 600 : 500,
                transition: 'all 0.2s ease',
              }}
            >
              <item.icon size={22} strokeWidth={isActive ? 2.5 : 2} />
              <span style={{ fontSize: '15px' }}>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
      
      <style>{`
        @media (min-width: 768px) {
          .mobile-nav { display: none !important; }
          .desktop-sidebar { display: flex !important; }
        }
      `}</style>
    </>
  );
}
