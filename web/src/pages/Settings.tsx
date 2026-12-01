import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bike as BikeIcon, Pencil, Link2, KeyRound, Sun, Moon, SmartphoneNfc, ChevronDown, Check } from 'lucide-react';
import { db, bikeDisplayName, bikeOwnedSince, contrastingTextColor } from '../db';
import { useBike } from '../hooks/useBike';
import { BikeForm } from '../components/BikeForm';
import type { BikeFormValues } from '../components/BikeForm';
import { BackupRows } from '../components/BackupRows';
import { PageHeader } from '../components/PageHeader';
import { Switch } from '../components/Switch';
import { SheetModal } from '../components/SheetModal';
import { PrivacyPolicy } from '../components/PrivacyPolicy';
import { CurrencyFormatter } from '../utils/currencyFormatter';
import { notify, askNumber } from '../utils/feedback';
import {
  getChainLubeInfo, setChainLubeBaseline, snapToInterval, dismissKeySwitchNotification,
  scheduleMonthlyKeySwitch, cancelMonthlyKeySwitch,
} from '../utils/notifications';
import {
  setChainLubeInterval, isKeyReminderEnabled, setKeyReminderEnabled, isChainLubeEnabled, setChainLubeEnabled,
} from '../utils/preferences';
import type { ThemePref } from '../App';

const INTERVAL_PRESETS = [300, 500, 700, 1000];
const km = (n: number) => `${Math.round(n).toLocaleString('en-IN')} km`;

function GroupTitle({ children }: { children: string }) {
  return <h2 className="settings-group-title">{children}</h2>;
}

export function Settings({ themePref, setThemePref }: { themePref: ThemePref; setThemePref: (t: ThemePref) => void }) {
  const bike = useBike();
  const [editingBike, setEditingBike] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [lube, setLube] = useState(getChainLubeInfo());
  const [lubeOn, setLubeOn] = useState(isChainLubeEnabled());
  const [lubeOpen, setLubeOpen] = useState(false); // chain lube details folded by default
  const [keyReminder, setKeyReminder] = useState(isKeyReminderEnabled());

  // Best guess at the bike's current odometer: highest reading anywhere in the logs.
  const currentOdo = useLiveQuery(async () => {
    const [fuel, ride] = await Promise.all([db.fuelLogs.toArray(), db.rides.toArray()]);
    return Math.max(0, ...fuel.map(f => f.odometerReading || 0), ...ride.map(r => r.endKm || 0));
  }, []) ?? 0;
  const odometer = Math.max(currentOdo, bike?.startingOdometer ?? 0);
  // Real average of the last 5 fill-ups (same as Dashboard and Fuel log); null until there are some.
  const avgMileage = useLiveQuery(async () => {
    const recent = (await db.fuelLogs.orderBy("date").toArray()).filter(l => l.efficiency).slice(-5);
    return recent.length ? recent.reduce((a, l) => a + l.efficiency!, 0) / recent.length : null;
  }, []) ?? null;


  const handleSaveBike = async ({ bike: values }: BikeFormValues) => {
    if (!bike?.id) return;
    await db.bikes.update(bike.id, values);
    notify('Bike details saved', { tone: 'success' });
    setEditingBike(false);
  };

  // ----- chain lube -----
  const refreshLube = () => setLube(getChainLubeInfo());
  const kmLeft = lube.nextDueKm - odometer;
  const progress = odometer > 0 ? Math.min(1, Math.max(0, (odometer - lube.lastLubedKm) / lube.intervalKm)) : 0;
  const overdue = odometer > 0 && kmLeft <= 0;
  const dueSoon = !overdue && odometer > 0 && kmLeft <= lube.intervalKm * 0.15;
  const barColor = overdue ? '#F43F5E' : dueSoon ? '#F59E0B' : 'var(--gold-accent)';

  const chooseInterval = async (value: number | 'custom') => {
    let next = value;
    if (value === 'custom') {
      const n = await askNumber({ title: 'Custom interval', message: 'Remind me to lube the chain every… (km)', placeholder: 'e.g. 600', confirmLabel: 'Save' });
      if (!n) return;
      next = Math.round(n);
    }
    setChainLubeInterval(next as number);
    refreshLube();
  };

  const markLubed = async () => {
    let at = odometer;
    if (!at) {
      const n = await askNumber({ title: 'Current odometer', message: 'What does the odometer read now? (km)', placeholder: 'e.g. 5230', confirmLabel: 'Mark lubed' });
      if (!n) return;
      at = n;
    }
    setChainLubeBaseline(at);
    refreshLube();
    const from = snapToInterval(at, lube.intervalKm);
    notify(`Counted from ${km(from)}. Next lube due at ${km(from + lube.intervalKm)}.`, { title: 'Chain lube recorded', tone: 'success' });
  };

  const editLastLube = async () => {
    const n = await askNumber({ title: 'Last chain lube', message: `Odometer reading when you last lubed the chain (km). It's rounded down to a multiple of ${km(lube.intervalKm)}.`, placeholder: lube.lastLubedKm ? String(lube.lastLubedKm) : 'e.g. 5000', confirmLabel: 'Save' });
    if (!n) return;
    setChainLubeBaseline(n);
    refreshLube();
  };

  const toggleLube = (on: boolean) => {
    setChainLubeEnabled(on);
    setLubeOn(on);
  };

  // ----- key switch -----
  const toggleKeyReminder = async (on: boolean) => {
    setKeyReminder(on);
    setKeyReminderEnabled(on);
    if (on) await scheduleMonthlyKeySwitch();
    else await cancelMonthlyKeySwitch();
  };

  const isCustomInterval = !INTERVAL_PRESETS.includes(lube.intervalKm);

  return (
    <div className="animate-in" style={{ maxWidth: '720px', margin: '0 auto' }}>
      <PageHeader title="Settings" hideSettings />

      <div className="settings-stack">
        {/* ---------------- Bike ---------------- */}
        {bike && (
          <section className="summary-card" style={{ marginBottom: 0, padding: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div style={{
                width: '56px', height: '56px', borderRadius: '18px', flexShrink: 0,
                background: bike.color, border: '2px solid rgba(255,255,255,0.25)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <BikeIcon size={28} color={contrastingTextColor(bike.color)} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: '20px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {bikeDisplayName(bike)}
                </div>
                <div style={{ fontSize: '13px', color: 'var(--feature-muted)', marginTop: '2px' }}>
                  {[bike.nickname ? `${bike.make} ${bike.model}` : null, bikeOwnedSince(bike)].filter(Boolean).join(' · ') || 'Your bike'}
                </div>
              </div>
              <button className="pill-btn" onClick={() => setEditingBike(true)}
                style={{ background: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.18)', color: '#FFFFFF', padding: '8px 14px', flexShrink: 0 }}>
                <Pencil size={15} /> Edit
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginTop: '18px', paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
              <div>
                <div className="summary-label">Odometer</div>
                <div style={{ fontSize: '17px', fontWeight: 700, marginTop: '4px' }}>{odometer ? km(odometer) : '—'}</div>
              </div>
              <div>
                <div className="summary-label">Bought for</div>
                <div style={{ fontSize: '17px', fontWeight: 700, marginTop: '4px' }}>{bike.purchasePrice ? CurrencyFormatter.formatCompact(bike.purchasePrice) : '—'}</div>
              </div>
              <div>
                <div className="summary-label">{avgMileage ? "Mileage" : "Expected"}</div>
                <div style={{ fontSize: "17px", fontWeight: 700, marginTop: "4px" }}>{avgMileage ? `${avgMileage.toFixed(1)} km/L` : bike.expectedMileage ? `${bike.expectedMileage} km/L` : "—"}</div>
              </div>
            </div>
          </section>
        )}
        {bike && editingBike && (
          <SheetModal title="Edit bike" onClose={() => setEditingBike(false)}>
            <BikeForm initial={bike} submitLabel="Save" onSubmit={handleSaveBike} onCancel={() => setEditingBike(false)} />
          </SheetModal>
        )}

        {/* ---------------- Maintenance ---------------- */}
        <section>
          <GroupTitle>Maintenance reminders</GroupTitle>
          <div className="settings-group">
            {/* Collapsed: one row with the status. Tap to open the details. */}
            <div
              className="settings-row"
              role="button"
              tabIndex={0}
              aria-expanded={lubeOn && lubeOpen}
              onClick={() => lubeOn && setLubeOpen(o => !o)}
              onKeyDown={e => { if (lubeOn && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setLubeOpen(o => !o); } }}
              style={{ cursor: lubeOn ? 'pointer' : 'default' }}
            >
              <div className="row-icon tint-gold"><Link2 size={19} /></div>
              <div className="row-text">
                <div className="row-title">Chain lube</div>
                <div className="row-sub" style={{ color: lubeOn && overdue ? '#F43F5E' : undefined, fontWeight: lubeOn && overdue ? 600 : undefined }}>
                  {!lubeOn ? 'Off'
                    : odometer === 0 ? `Every ${km(lube.intervalKm)}`
                    : overdue ? `Overdue by ${km(-kmLeft)}`
                    : `Next lube in ${km(kmLeft)}`}
                </div>
                {lubeOn && odometer > 0 && !lubeOpen && (
                  <div className="progress-track" style={{ height: '4px', marginTop: '8px', maxWidth: '220px' }}>
                    <div className="progress-fill" style={{ width: `${Math.max(progress * 100, 3)}%`, background: barColor }} />
                  </div>
                )}
              </div>
              {lubeOn && (
                <ChevronDown size={18} className="row-chevron" style={{ transition: 'transform 0.2s', transform: lubeOpen ? 'rotate(180deg)' : 'none' }} />
              )}
              <span onClick={e => e.stopPropagation()} style={{ display: 'flex' }}>
                <Switch checked={lubeOn} onChange={on => { toggleLube(on); if (!on) setLubeOpen(false); }} label="Chain lube reminder" />
              </span>
            </div>

            {lubeOn && lubeOpen && (
              <div className="settings-block lube-details" style={{ paddingTop: '4px', paddingLeft: '66px' }}>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${Math.max(progress * 100, odometer ? 3 : 0)}%`, background: barColor }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '12px', color: 'var(--text-tertiary)', gap: '8px' }}>
                  <span>Last lubed at {km(lube.lastLubedKm)} · <button className="link-btn" onClick={editLastLube} style={{ fontSize: '12px' }}>Edit</button></span>
                  <span style={{ whiteSpace: 'nowrap' }}>Due at {km(lube.nextDueKm)}</span>
                </div>

                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', margin: '16px 0 8px' }}>Remind me every</div>
                <div className="chips">
                  {INTERVAL_PRESETS.map(v => (
                    <button key={v} className={`chip ${lube.intervalKm === v ? 'active' : ''}`} onClick={() => chooseInterval(v)}>
                      {v.toLocaleString('en-IN')} km
                    </button>
                  ))}
                  <button className={`chip ${isCustomInterval ? 'active' : ''}`} onClick={() => chooseInterval('custom')}>
                    {isCustomInterval ? `${lube.intervalKm.toLocaleString('en-IN')} km` : 'Custom'}
                  </button>
                </div>

                <button className={`pill-btn ${overdue || dueSoon ? 'primary' : ''}`} onClick={markLubed} style={{ marginTop: '16px', width: '100%' }}>
                  <Check size={17} /> Mark as lubed{odometer ? ` · counts from ${km(snapToInterval(odometer, lube.intervalKm))}` : ''}
                </button>
              </div>
            )}

            <div className="settings-row">
              <div className="row-icon tint-violet"><KeyRound size={19} /></div>
              <div className="row-text">
                <div className="row-title">Monthly key switch</div>
                <div className="row-sub">
                  {keyReminder ? '1st of every month at 9:00 AM. Keeps the immobiliser healthy.' : 'Off · for bikes with a transponder key'}
                </div>
                {keyReminder && (
                  <button className="link-btn" style={{ marginTop: '6px' }} onClick={async () => {
                    await dismissKeySwitchNotification();
                    notify('Marked as done for this month', { tone: 'success' });
                  }}>
                    Done for this month
                  </button>
                )}
              </div>
              <Switch checked={keyReminder} onChange={toggleKeyReminder} label="Monthly key switch reminder" />
            </div>

          </div>
        </section>

        {/* ---------------- Appearance ---------------- */}
        <section>
          <GroupTitle>Appearance</GroupTitle>
          <div className="settings-group">
            <div className="settings-block">
              <div className="segmented" role="radiogroup" aria-label="Theme">
                {([['light', 'Light', Sun], ['dark', 'Dark', Moon], ['system', 'System', SmartphoneNfc]] as const).map(([value, label, Icon]) => (
                  <button key={value} role="radio" aria-checked={themePref === value} className={themePref === value ? 'active' : ''} onClick={() => setThemePref(value)}>
                    <Icon size={16} /> {label}
                  </button>
                ))}
              </div>
              <div className="row-sub" style={{ marginTop: '10px', paddingLeft: '4px' }}>
                {themePref === 'system' ? 'Follows your phone’s light or dark setting.' : `Always ${themePref}.`}
              </div>
            </div>
          </div>
        </section>

        {/* ---------------- Backup ---------------- */}
        <section>
          <GroupTitle>Backup &amp; restore</GroupTitle>
          <div className="settings-group">
            <BackupRows />
          </div>
        </section>

        {/* ---------------- About ---------------- */}
        <section style={{ textAlign: 'center', padding: '8px 16px 24px' }}>
          <img src="/logo.png" alt="" style={{ width: '64px', height: '64px', borderRadius: '16px', boxShadow: 'var(--shadow-md)' }} />
          <div style={{ fontSize: '18px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', marginTop: '12px', color: 'var(--text-primary)' }}>Moto Diary</div>
          <div style={{ fontSize: '13px', color: 'var(--text-tertiary)', marginTop: '2px' }}>Version 2.1</div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '320px', margin: '12px auto 0', lineHeight: 1.5 }}>
            Fuel, rides, service and costs for your motorcycle. No account, no ads. Everything stays on your phone.
          </p>
          <button
            type="button"
            onClick={() => setShowPrivacy(true)}
            style={{ marginTop: '14px', background: 'none', border: 'none', color: 'var(--gold-accent)', fontSize: '14px', fontWeight: 600, cursor: 'pointer', padding: '8px' }}
          >
            Privacy policy
          </button>
        </section>
        {showPrivacy && (
          <SheetModal title="Privacy policy" onClose={() => setShowPrivacy(false)}>
            <PrivacyPolicy />
          </SheetModal>
        )}
      </div>
    </div>
  );
}
