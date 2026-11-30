import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Navigation } from './components/Navigation';
import { Dashboard } from './pages/Dashboard';
import { Accessories } from './pages/Accessories';
import { FuelLog } from './pages/FuelLog';
import { Gallery } from './pages/Gallery';
import { Rides } from './pages/Rides';
import { Settings } from './pages/Settings';
import { useEffect, useState } from 'react';
import { initNotifications } from './utils/notifications';
import { useBike } from './hooks/useBike';
import { Onboarding } from './pages/Onboarding';
import { NativeShell } from './components/NativeShell';
import { FeedbackHost } from './components/FeedbackHost';

export type ThemePref = 'light' | 'dark' | 'system';

function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const bike = useBike();
  const bikeLoaded = !!bike;

  useEffect(() => {
    // Initialize notifications (permissions, channel, monthly key reminder) once the
    // bike profile exists, so the DB upgrade has written its reminder preferences first.
    if (bikeLoaded) initNotifications();
  }, [bikeLoaded]);

  // Theme preference: 'light' | 'dark' | 'system' (follows the phone). Saved in st_theme.
  const [themePref, setThemePref] = useState<ThemePref>(() => {
    try {
      const saved = localStorage.getItem('st_theme');
      // First launch opens in light mode; the user can pick Dark or System in Settings.
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try { localStorage.setItem('st_theme', themePref); } catch { /* ignore */ }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => setTheme(themePref === 'system' ? (media.matches ? 'dark' : 'light') : themePref);
    apply();
    if (themePref !== 'system') return;
    media.addEventListener('change', apply); // follow the phone switching light/dark
    return () => media.removeEventListener('change', apply);
  }, [themePref]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, [theme]);

  // undefined = still loading from IndexedDB; null = first launch, needs onboarding
  if (bike === undefined) return null;
  if (bike === null) return <><Onboarding /><FeedbackHost /></>;

  return (
    <BrowserRouter>
      <NativeShell theme={theme} />
      <FeedbackHost />
      <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--pearl-white)' }}>
        <Navigation />
        
        <main className="main-content" style={{
          flex: 1,
          padding: '24px 16px',
          paddingBottom: '110px', // Space for mobile nav
          maxWidth: '100%',
        }}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/accessories" element={<Accessories />} />
            <Route path="/fuel" element={<FuelLog />} />
            <Route path="/gallery" element={<Gallery />} />
            <Route path="/rides" element={<Rides />} />
            <Route path="/settings" element={<Settings themePref={themePref} setThemePref={setThemePref} />} />
          </Routes>
        </main>
      </div>
      
      <style>{`
        @media (min-width: 768px) {
          .main-content {
            margin-left: 240px; /* Space for desktop sidebar */
            padding: 32px 48px;
            padding-bottom: 32px !important;
          }
        }
      `}</style>
    </BrowserRouter>
  );
}

export default App;
