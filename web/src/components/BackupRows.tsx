import { useRef, useState } from 'react';
import { CloudUpload, RotateCcw, ChevronRight } from 'lucide-react';
import { createBackup, getLastBackup, inspectBackup, restoreBackup } from '../utils/backup';
import { notify, ask } from '../utils/feedback';

/**
 * Checks a backup file, asks for confirmation, restores it and reloads the app.
 * Shared by Settings and the first-run welcome screen.
 */
export async function restoreWithConfirm(file: File, onProgress: (message: string, fraction: number) => void = () => {}) {
  onProgress('Checking backup…', 0);
  const header = await inspectBackup(file);
  const c = header.counts;
  const n = (count: number | undefined, one: string, many: string) => count ? `${count} ${count === 1 ? one : many}` : '';
  const summary = [
    n(c.fuelLogs, 'fill-up', 'fill-ups'),
    n(c.rides, 'ride', 'rides'),
    n(c.accessories, 'expense', 'expenses'),
    n(c.photos, 'photo/video', 'photos/videos'),
  ].filter(Boolean).join(', ') || 'no entries';
  const made = new Date(header.exportedAt).toLocaleString();
  const ok = await ask({
    title: 'Restore this backup?',
    message: `Made ${made}.
It contains ${summary}.

This replaces everything currently in SpeedTrack on this phone.`,
    confirmLabel: 'Replace my data',
    destructive: true,
  });
  if (!ok) return false;
  const rows = await restoreBackup(file, header, onProgress);
  notify(`Restored ${rows} items. Reloading…`, { title: 'Backup restored', tone: 'success' });
  setTimeout(() => window.location.reload(), 1200);
  return true;
}

function describeAge(d: Date | null): string {
  if (!d) return 'Everything, including photos. Never backed up yet';
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  const when = days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  return `Everything, including photos. Last backup ${when}`;
}

export function BackupRows() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<null | 'backup' | 'restore'>(null);
  const [progress, setProgress] = useState('');
  const [lastBackup, setLastBackup] = useState(getLastBackup());

  const onProgress = (message: string, fraction: number) => setProgress(`${message} ${Math.round(fraction * 100)}%`);

  const handleBackup = async () => {
    setBusy('backup');
    try {
      const { rows } = await createBackup(onProgress);
      if (rows >= 0) {
        setLastBackup(getLastBackup());
        notify('Keep the file somewhere safe, like Google Drive.', { title: 'Backup created', tone: 'success' });
      }
    } catch (err) {
      console.error(err);
      notify(String((err as Error).message ?? err), { title: 'Backup failed', tone: 'error' });
    } finally {
      setBusy(null);
      setProgress('');
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileRef.current) fileRef.current.value = '';
    if (!file) return;
    setBusy('restore');
    try {
      await restoreWithConfirm(file, onProgress);
    } catch (err) {
      console.error(err);
      notify((err as Error).message ?? String(err), { title: "Couldn't restore", tone: 'error' });
    } finally {
      setBusy(null);
      setProgress('');
    }
  };

  return (
    <>
      <button className="settings-row" onClick={handleBackup} disabled={!!busy}>
        <div className="row-icon tint-teal"><CloudUpload size={19} /></div>
        <div className="row-text">
          <div className="row-title">Back up now</div>
          <div className="row-sub">{busy === 'backup' ? progress : describeAge(lastBackup)}</div>
        </div>
        {busy === 'backup' ? <span className="row-sub">…</span> : <ChevronRight size={18} className="row-chevron" />}
      </button>

      <input ref={fileRef} type="file" accept=".json,application/json,text/plain,*/*" style={{ display: 'none' }} onChange={handleRestoreFile} />
      <button className="settings-row" onClick={() => fileRef.current?.click()} disabled={!!busy}>
        <div className="row-icon tint-blue"><RotateCcw size={19} /></div>
        <div className="row-text">
          <div className="row-title">Restore from backup</div>
          <div className="row-sub">{busy === 'restore' ? progress : 'Bring your data to a new phone'}</div>
        </div>
        {busy === 'restore' ? <span className="row-sub">…</span> : <ChevronRight size={18} className="row-chevron" />}
      </button>
    </>
  );
}
