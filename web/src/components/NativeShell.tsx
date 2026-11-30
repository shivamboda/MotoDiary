import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { handleBack } from '../utils/backButton';

/**
 * Android behaviour that a web page doesn't get for free:
 * - status bar icons dark on the light theme, light on the dark theme
 * - back button closes an open form first, then returns to the home tab, then leaves the app
 */
export function NativeShell({ theme }: { theme: 'light' | 'dark' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    // "Light" = dark icons for a light background; "Dark" = light icons for a dark background.
    SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
  }, [theme]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const sub = App.addListener('backButton', () => {
      if (handleBack()) return; // an open form/panel closed itself
      if (pathRef.current !== '/') {
        navigate('/', { replace: true });
        return;
      }
      App.minimizeApp(); // like other Android apps: back on the home screen leaves the app
    });
    return () => {
      sub.then(s => s.remove());
    };
  }, [navigate]);

  return null;
}
