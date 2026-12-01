import { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { Ride } from '../db';

const NO_RIDES: Ride[] = [];
import { Bike, Pencil } from 'lucide-react';
import { SwipeableRow } from '../components/SwipeableRow';
import { PageHeader } from '../components/PageHeader';
import { Fab } from '../components/Fab';
import { EmptyState } from '../components/EmptyState';
import { toInputDate } from '../components/fields';
import { useBackClose } from '../utils/backButton';
import { notify, deleteWithUndo } from '../utils/feedback';

export function Rides() {
  const rides = useLiveQuery(() => db.rides.orderBy('date').reverse().toArray()) ?? NO_RIDES;
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [startKm, setStartKm] = useState('');
  const [endKm, setEndKm] = useState('');
  const [date, setDate] = useState(toInputDate(Date.now()));
  const [notes, setNotes] = useState('');

  const totalDistance = useMemo(() => {
    return rides.reduce((sum, ride) => sum + (ride.distance || 0), 0);
  }, [rides]);

  // Odometer at the end of the most recent ride, offered as the next start reading.
  const lastEnd = rides[0]?.endKm;

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setStartKm('');
    setEndKm('');
    setDate(toInputDate(Date.now()));
    setNotes('');
  };

  // Android back button closes the form instead of leaving the page.
  useBackClose(showForm, () => resetForm());

  // New ride starts from the latest known odometer reading (last ride, fill-up or setup).
  const openNew = async () => {
    resetForm();
    setShowForm(true);
    const [lastRide, lastFuel, bike] = await Promise.all([
      db.rides.orderBy("date").last(),
      db.fuelLogs.orderBy("date").last(),
      db.bikes.toCollection().first(),
    ]);
    const latest = Math.max(lastRide?.endKm ?? 0, lastFuel?.odometerReading ?? 0, bike?.startingOdometer ?? 0);
    if (latest > 0) setStartKm(prev => prev || String(latest));
  };

  const handleEdit = (ride: typeof rides[0]) => {
    setEditingId(ride.id!);
    setStartKm(ride.startKm.toString());
    setEndKm(ride.endKm.toString());
    setDate(new Date(ride.date).toISOString().split('T')[0]);
    setNotes(ride.notes || '');
    setShowForm(true);
    // Scroll to top so form is visible
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSave = async () => {
    if (!startKm || !endKm) {
      notify('Add the start and end odometer readings to save this ride.', { title: 'Missing details', tone: 'error' });
      return;
    }
    const start = parseFloat(startKm);
    const end = parseFloat(endKm);
    if (end <= start) {
      notify('The end reading must be higher than the start reading.', { title: 'Check the odometer', tone: 'error' });
      return;
    }

    const rideData = {
      date: new Date(date).getTime() || Date.now(),
      startKm: start,
      endKm: end,
      distance: end - start,
      notes
    };

    if (editingId) {
      await db.rides.update(editingId, rideData);
    } else {
      await db.rides.add(rideData);
    }

    notify(editingId ? 'Ride updated' : 'Ride saved', { tone: 'success' });
    resetForm();
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    if (editingId === id) resetForm();
    await deleteWithUndo(db.rides, id, 'Ride');
  };

  const longest = rides.reduce((m, r) => Math.max(m, r.distance || 0), 0);
  const fmtKm = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 });

  return (
    <div className="animate-in" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <PageHeader title="Rides" subtitle={rides.length ? `${rides.length} ride${rides.length === 1 ? '' : 's'} logged` : undefined} />

      {rides.length > 0 && !showForm && (
        <div className="summary-card animate-in">
          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr', gap: '12px', alignItems: 'end' }}>
            <div>
              <div className="summary-label">Total distance</div>
              <div style={{ fontSize: '28px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', marginTop: '4px', lineHeight: 1.1 }}>
                {fmtKm(totalDistance)} <span style={{ fontSize: '14px', color: 'var(--gold-accent)' }}>km</span>
              </div>
            </div>
            <div>
              <div className="summary-label">Rides</div>
              <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', marginTop: '4px' }}>{rides.length}</div>
            </div>
            <div>
              <div className="summary-label">Longest</div>
              <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', marginTop: '4px' }}>
                {fmtKm(longest)} <span style={{ fontSize: '12px', color: 'var(--gold-accent)' }}>km</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="card form-card animate-in">
          <h3 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '20px' }}>{editingId ? 'Edit ride' : 'New ride'}</h3>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Start odometer (km)</label>
              <input type="number" inputMode="decimal" className="form-input" placeholder={lastEnd ? `Last: ${lastEnd}` : 'e.g. 1500'} value={startKm} onChange={e => setStartKm(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">End odometer (km)</label>
              <input type="number" inputMode="decimal" className="form-input" placeholder="e.g. 1650" value={endKm} onChange={e => setEndKm(e.target.value)} />
            </div>
            <div className="form-group full">
              <label className="form-label">Date</label>
              <input type="date" className="form-input" value={date} onChange={e => setDate(e.target.value)} max={toInputDate(Date.now())} />
            </div>
            <div className="form-group full">
              <label className="form-label">Notes</label>
              <input type="text" className="form-input" placeholder="Where you went, who with" value={notes} onChange={e => setNotes(e.target.value)} />
            </div>
          </div>
          <div className="form-actions">
            <button className="btn-secondary" onClick={resetForm}>Cancel</button>
            <button className="btn-primary" onClick={handleSave}>{editingId ? 'Update' : 'Save'}</button>
          </div>
        </div>
      )}

      {rides.length === 0 && !showForm ? (
        <EmptyState
          icon={Bike}
          title="No rides yet"
          subtitle="Log a trip with your start and end odometer readings to build up your riding history."
          actionLabel="Log first ride"
          onAction={openNew}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} className="animate-in-delayed list-with-fab">
          {rides.map((ride, idx) => (
            <SwipeableRow key={ride.id} onDelete={() => handleDelete(ride.id)} deleteConfirmMessage="Delete this ride log?">
              <div className="card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', animationDelay: `${idx * 0.05}s`, borderRadius: 0, boxShadow: 'none', border: 'none' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', marginBottom: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '22px', fontWeight: 800, color: 'var(--gold-accent)', fontFamily: 'Outfit' }}>{fmtKm(ride.distance)} km</span>
                    <span style={{ fontSize: '13px', color: 'var(--text-tertiary)', fontWeight: 500 }}>
                      {new Date(ride.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                  {ride.notes && (
                    <div style={{ fontSize: '15px', color: 'var(--text-primary)', fontWeight: 500, marginBottom: '4px', overflowWrap: 'anywhere' }}>{ride.notes}</div>
                  )}
                  <div style={{ fontSize: '13px', color: 'var(--text-tertiary)' }}>
                    Odo {ride.startKm.toLocaleString()} → {ride.endKm.toLocaleString()} km
                  </div>
                </div>
                <button className="btn-ghost" onClick={() => handleEdit(ride)} aria-label="Edit" style={{ color: 'var(--text-tertiary)', flexShrink: 0 }}>
                  <Pencil size={18} />
                </button>
              </div>
            </SwipeableRow>
          ))}
        </div>
      )}

      {!showForm && <Fab label="Add ride" onClick={openNew} />}
    </div>
  );
}
