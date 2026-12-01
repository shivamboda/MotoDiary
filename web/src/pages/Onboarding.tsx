import { useRef, useState } from 'react';
import { ArrowLeft, Fuel, BellRing, Wallet, RotateCcw, Bike as BikeIcon } from 'lucide-react';
import { db, contrastingTextColor } from '../db';
import { Field, TextInput, DateField, ColorPicker, Choices, POPULAR_BIKES } from '../components/fields';
import { setChainLubeBaseline } from '../utils/notifications';
import { useBackClose } from '../utils/backButton';
import { notify } from '../utils/feedback';
import { restoreWithConfirm } from '../components/BackupRows';

const OTHER = 'Other';
const STEPS = 4; // question steps after the welcome screen

const num = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * First-run setup: a welcome screen, then one topic per step with a progress bar.
 * Only make + model are required; everything else can be skipped and edited later.
 */
export function Onboarding() {
  const [step, setStep] = useState(0);
  const [brand, setBrand] = useState('');
  const [otherMake, setOtherMake] = useState('');
  const [model, setModel] = useState('');
  const [nickname, setNickname] = useState('');
  const [color, setColor] = useState('#F2F4F7');
  const [odometer, setOdometer] = useState('');
  const [mileage, setMileage] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [price, setPrice] = useState('');
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState('');
  const restoreRef = useRef<HTMLInputElement>(null);

  const make = brand === OTHER ? otherMake.trim() : brand;
  const bikeValid = !!make && !!model.trim();
  const back = () => setStep(s => Math.max(0, s - 1));
  useBackClose(step > 0, back); // Android back button goes to the previous step

  const finish = async () => {
    if (!bikeValid || saving) return;
    setSaving(true);
    const startingOdometer = num(odometer);
    setChainLubeBaseline(startingOdometer ?? 0);
    await db.bikes.add({
      make,
      model: model.trim(),
      nickname: nickname.trim() || undefined,
      color,
      purchasePrice: num(price),
      purchaseDate: purchaseDate ? new Date(`${purchaseDate}T00:00:00`).getTime() : null,
      startingOdometer,
      expectedMileage: num(mileage),
      createdAt: Date.now(),
    });
    notify('Start by logging your next fill-up.', { title: `${nickname.trim() || model.trim()} is all set`, tone: 'success' });
  };

  const next = () => {
    if (step === 1 && !bikeValid) return;
    if (step >= STEPS) finish();
    else setStep(s => s + 1);
  };
  const onEnter = (e: React.KeyboardEvent) => { if (e.key === 'Enter') next(); };

  // ---------------- Welcome ----------------
  if (step === 0) {
    return (
      <div className="setup" style={{ paddingTop: 'calc(20px + var(--safe-area-inset-top, env(safe-area-inset-top, 0px)))' }}>
        <div className="setup-body" style={{ paddingTop: 0 }}>
          <div style={{
            borderRadius: '28px', overflow: 'hidden', background: '#000B23',
            boxShadow: '0 20px 40px rgba(0, 11, 35, 0.25)', aspectRatio: '16 / 11', position: 'relative',
          }}>
            <img src="/welcome-bike.webp" alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', transform: 'scale(1.12) translateY(5%)' }} />
            <div style={{ position: 'absolute', left: '20px', top: '18px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <img src="/logo.png" alt="" style={{ width: '32px', height: '32px', borderRadius: '9px' }} />
              <span style={{ color: '#FFFFFF', fontWeight: 700, fontFamily: 'Outfit, sans-serif', fontSize: '17px' }}>Moto Diary</span>
            </div>
          </div>

          <h1 className="setup-title" style={{ marginTop: '28px' }}>Your bike's logbook, in your pocket</h1>
          <p className="setup-sub" style={{ marginBottom: '24px' }}>Know exactly what your motorcycle costs to run, and never miss its care.</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {[
              { Icon: Fuel, tint: 'tint-gold', title: 'Fuel & mileage', text: 'Scan a receipt and your km/L is worked out for you' },
              { Icon: BellRing, tint: 'tint-violet', title: 'Service reminders', text: 'Chain lube and key switch, right on time' },
              { Icon: Wallet, tint: 'tint-teal', title: 'Every rupee counted', text: 'Fuel, service and accessories in one place' },
            ].map(({ Icon, tint, title, text }) => (
              <div key={title} style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <div className={`row-icon ${tint}`} style={{ width: '40px', height: '40px', borderRadius: '12px' }}><Icon size={20} /></div>
                <div>
                  <div className="row-title">{title}</div>
                  <div className="row-sub">{text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="setup-footer">
          <button className="setup-cta" onClick={() => setStep(1)}>Get started</button>
          <input ref={restoreRef} type="file" accept=".json,application/json,text/plain,*/*" style={{ display: 'none' }}
            onChange={async e => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                await restoreWithConfirm(file, (m, f) => setRestoring(`${m} ${Math.round(f * 100)}%`));
              } catch (err) {
                notify((err as Error).message ?? String(err), { title: "Couldn't restore", tone: 'error' });
              } finally {
                setRestoring('');
              }
            }} />
          <button className="setup-skip" onClick={() => restoreRef.current?.click()} disabled={!!restoring}>
            <RotateCcw size={15} style={{ verticalAlign: '-2px', marginRight: '6px' }} />
            {restoring || 'I have a backup, restore it'}
          </button>
        </div>
      </div>
    );
  }

  // ---------------- Steps 1-4 ----------------
  const optionalStep = step >= 2;
  return (
    <div className="setup">
      <div className="setup-top">
        <button className="setup-back" onClick={back} aria-label="Back"><ArrowLeft size={22} /></button>
        <div className="setup-progress" aria-label={`Step ${step} of ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => <span key={i} className={i < step ? 'done' : ''} />)}
        </div>
        <span className="setup-step-count">{step}/{STEPS}</span>
      </div>

      <div className="setup-body" key={step}>
        {step === 1 && (
          <>
            <h1 className="setup-title">What do you ride?</h1>
            <p className="setup-sub">Pick your bike's brand, then its model.</p>
            <div className="setup-fields">
              <Field label="Brand">
                <Choices options={[...Object.keys(POPULAR_BIKES), OTHER]} value={brand} onChange={b => { setBrand(b); if (b !== brand) setModel(''); }} />
              </Field>
              {brand === OTHER && (
                <Field label="Brand name">
                  <TextInput autoFocus placeholder="e.g. Ducati" value={otherMake} onChange={e => setOtherMake(e.target.value)} onKeyDown={onEnter} />
                </Field>
              )}
              {brand && (
                <Field label="Model">
                  <TextInput
                    placeholder={POPULAR_BIKES[brand]?.[0] ? `e.g. ${POPULAR_BIKES[brand][0]}` : 'e.g. Scrambler 800'}
                    value={model}
                    onChange={e => setModel(e.target.value)}
                    onKeyDown={onEnter}
                  />
                  {POPULAR_BIKES[brand] && (
                    <div style={{ marginTop: '4px' }}>
                      <Choices options={POPULAR_BIKES[brand]} value={model} onChange={setModel} />
                    </div>
                  )}
                </Field>
              )}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="setup-title">Make it yours</h1>
            <p className="setup-sub">Give your bike a name and pick its colour. It shows on your home screen.</p>
            {/* live preview */}
            <div className="summary-card" style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '24px' }}>
              <div style={{ width: '52px', height: '52px', borderRadius: '16px', background: color, border: '2px solid rgba(255,255,255,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <BikeIcon size={26} color={contrastingTextColor(color)} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '19px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nickname.trim() || `${make} ${model}`}</div>
                <div style={{ fontSize: '13px', color: 'var(--feature-muted)' }}>{nickname.trim() ? `${make} ${model}` : 'Your bike'}</div>
              </div>
            </div>
            <div className="setup-fields">
              <Field label="Nickname" optional>
                <TextInput autoFocus placeholder="e.g. Ghost" maxLength={30} value={nickname} onChange={e => setNickname(e.target.value)} onKeyDown={onEnter} />
              </Field>
              <Field label="Colour">
                <ColorPicker value={color} onChange={setColor} />
              </Field>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="setup-title">Riding details</h1>
            <p className="setup-sub">These help Moto Diary work out your mileage from day one.</p>
            <div className="setup-fields">
              <Field label="Current odometer" optional hint="The reading on your bike right now.">
                <TextInput autoFocus type="number" inputMode="decimal" placeholder="e.g. 4,250" suffix="km" value={odometer} onChange={e => setOdometer(e.target.value)} onKeyDown={onEnter} />
              </Field>
              <Field label="Expected mileage" optional hint="Shown until your own fill-ups give a real figure.">
                <TextInput type="number" inputMode="decimal" placeholder="e.g. 30" suffix="km/L" value={mileage} onChange={e => setMileage(e.target.value)} onKeyDown={onEnter} />
              </Field>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1 className="setup-title">Purchase details</h1>
            <p className="setup-sub">Add these to see the true cost of owning your bike.</p>
            <div className="setup-fields">
              <Field label="Date of purchase" optional>
                <DateField value={purchaseDate} onChange={setPurchaseDate} />
              </Field>
              <Field label="Purchase price" optional hint="On-road price, including insurance and registration.">
                <TextInput type="number" inputMode="decimal" placeholder="e.g. 2,50,000" prefix="₹" value={price} onChange={e => setPrice(e.target.value)} onKeyDown={onEnter} />
              </Field>
            </div>
          </>
        )}
      </div>

      <div className="setup-footer">
        <button className="setup-cta" onClick={next} disabled={(step === 1 && !bikeValid) || saving}>
          {step === STEPS ? 'Finish setup' : 'Continue'}
        </button>
        {optionalStep && (
          <button className="setup-skip" onClick={() => (step === STEPS ? finish() : setStep(s => s + 1))} disabled={saving}>
            {step === STEPS ? 'Skip and finish' : 'Skip for now'}
          </button>
        )}
      </div>
    </div>
  );
}
