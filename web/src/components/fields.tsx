import { useState } from 'react';
import type { ReactNode, InputHTMLAttributes } from 'react';
import { ColorSheet } from './ColorSheet';
import { Calendar, Check, Plus } from 'lucide-react';
import { contrastingTextColor } from '../db';

/** Label + control + optional hint, used by the setup flow and the Edit bike form. */
export function Field({ label, optional, hint, children }: { label: string; optional?: boolean; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {optional && <span className="optional">Optional</span>}
      </span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

/** Text/number input with optional prefix (e.g. ₹) and suffix (e.g. km). */
export function TextInput({ prefix, suffix, ...props }: { prefix?: string; suffix?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="input-wrap">
      {prefix && <span className="input-adorn">{prefix}</span>}
      <input {...props} />
      {suffix && <span className="input-adorn">{suffix}</span>}
    </div>
  );
}

/** Local yyyy-mm-dd (toISOString would shift the day in UTC+ timezones). */
export function toInputDate(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Date field that always shows a readable value ("14 Mar 2025" or a placeholder).
 * The phone's native date picker sits invisibly on top, so tapping opens it.
 */
export function DateField({ value, onChange, placeholder = 'Select a date' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const shown = value
    ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : placeholder;
  return (
    <div className="input-wrap date-field">
      <Calendar size={18} color="var(--text-tertiary)" />
      <span className={`date-text ${value ? '' : 'empty'}`}>{shown}</span>
      <input type="date" value={value} max={toInputDate(Date.now())} onChange={e => onChange(e.target.value)} aria-label="Date" />
    </div>
  );
}

export const BIKE_COLORS: { name: string; hex: string }[] = [
  { name: 'White', hex: '#F2F4F7' },
  { name: 'Black', hex: '#1A1A1A' },
  { name: 'Grey', hex: '#7A7F87' },
  { name: 'Silver', hex: '#C0C4CA' },
  { name: 'Red', hex: '#D62828' },
  { name: 'Orange', hex: '#F77F00' },
  { name: 'Yellow', hex: '#F4C430' },
  { name: 'Green', hex: '#2A9D4B' },
  { name: 'Blue', hex: '#1D4ED8' },
];

/** Colour swatches plus a custom colour picker. */
export function ColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const [picking, setPicking] = useState(false);
  const isPreset = BIKE_COLORS.some(c => c.hex.toLowerCase() === value.toLowerCase());
  return (
    <div className="color-grid" role="radiogroup" aria-label="Bike colour">
      {BIKE_COLORS.map(c => {
        const selected = c.hex.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={c.hex}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={c.name}
            title={c.name}
            className={`color-swatch ${selected ? 'selected' : ''}`}
            style={{ background: c.hex }}
            onClick={() => onChange(c.hex)}
          >
            {selected && <Check size={18} color={contrastingTextColor(c.hex)} strokeWidth={3} />}
          </button>
        );
      })}
      <button
        type="button"
        className={`color-swatch ${!isPreset ? 'selected' : ''}`}
        title="Custom colour"
        aria-label="Custom colour"
        style={{ background: isPreset ? 'conic-gradient(#F43F5E, #F59E0B, #20C997, #4361EE, #8B5CF6, #F43F5E)' : value }}
        onClick={() => setPicking(true)}
      >
        {isPreset ? <Plus size={18} color="#FFFFFF" strokeWidth={3} /> : <Check size={18} color={contrastingTextColor(value)} strokeWidth={3} />}
      </button>
      {picking && (
        <ColorSheet initial={value} onClose={() => setPicking(false)} onDone={hex => { onChange(hex); setPicking(false); }} />
      )}
    </div>
  );
}

/** Tappable options (e.g. bike brands). */
export function Choices({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="choice-grid">
      {options.map(o => (
        <button key={o} type="button" className={`choice ${value === o ? 'selected' : ''}`} onClick={() => onChange(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}

const BIKE_MODELS: Record<string, string[]> = {
  'Aprilia': ['RS 457', 'Tuono 457', 'RS 660', 'Tuono 660', 'Tuareg 660', 'SR 125', 'SR 160', 'SXR 160'],
  'Bajaj': ['Platina 100', 'Platina 110', 'CT 110X', 'Freedom 125', 'Pulsar 125', 'Pulsar 150', 'Pulsar N125', 'Pulsar N150', 'Pulsar N160', 'Pulsar NS125', 'Pulsar NS160', 'Pulsar NS200', 'Pulsar NS400Z', 'Pulsar RS200', 'Pulsar 220F', 'Avenger Street 160', 'Avenger Cruise 220', 'Dominar 250', 'Dominar 400'],
  'Benelli': ['Imperiale 400', 'Leoncino 500', 'TRK 502', 'TRK 502X', '502C'],
  'BMW': ['G 310 R', 'G 310 GS', 'G 310 RR', 'F 900 R', 'F 900 GS', 'R 12', 'R 1300 GS', 'R nineT', 'S 1000 RR', 'M 1000 RR'],
  'BSA': ['Gold Star 650'],
  'Ducati': ['Scrambler Icon', 'Scrambler Full Throttle', 'Monster', 'Hypermotard 950', 'Panigale V2', 'Panigale V4', 'Streetfighter V2', 'Streetfighter V4', 'Multistrada V2', 'Multistrada V4', 'DesertX', 'Diavel V4'],
  'Harley-Davidson': ['X440', 'Nightster', 'Sportster S', 'Pan America 1250', 'Street Bob', 'Fat Bob', 'Fat Boy', 'Heritage Classic', 'Road Glide', 'Street Glide'],
  'Hero': ['HF 100', 'HF Deluxe', 'Splendor Plus', 'Super Splendor', 'Passion Plus', 'Glamour', 'Xtreme 125R', 'Xtreme 160R 4V', 'Xtreme 200S', 'Xpulse 200 4V', 'Karizma XMR', 'Mavrick 440', 'Destini 125', 'Pleasure Plus', 'Xoom 110'],
  'Honda': ['Shine 100', 'Shine 125', 'Livo', 'SP 125', 'SP 160', 'Unicorn', 'Hornet 2.0', 'CB200X', 'CB300F', 'CB300R', "H'ness CB350", 'CB350', 'CB350RS', 'NX500', 'CB650R', 'CBR650R', 'XL750 Transalp', 'Africa Twin', 'Gold Wing', 'Activa', 'Activa 125', 'Dio', 'Dio 125'],
  'Husqvarna': ['Svartpilen 250', 'Svartpilen 401', 'Vitpilen 250'],
  'Jawa': ['42', '42 Bobber', '42 FJ', '350', 'Perak'],
  'Kawasaki': ['W175', 'Ninja 300', 'Ninja 500', 'Ninja 650', 'Ninja ZX-4R', 'Ninja ZX-6R', 'Ninja ZX-10R', 'Z650', 'Z900', 'Eliminator', 'Vulcan S', 'Versys 650', 'Versys 1100', 'KLX 230'],
  'KTM': ['125 Duke', '200 Duke', '250 Duke', '390 Duke', 'RC 125', 'RC 200', 'RC 390', '250 Adventure', '390 Adventure', '390 Enduro R'],
  'Royal Enfield': ['Hunter 350', 'Classic 350', 'Bullet 350', 'Meteor 350', 'Goan Classic 350', 'Scram 440', 'Himalayan 450', 'Guerrilla 450', 'Interceptor 650', 'Continental GT 650', 'Super Meteor 650', 'Shotgun 650', 'Bear 650', 'Classic 650'],
  'Suzuki': ['Gixxer', 'Gixxer SF', 'Gixxer 250', 'Gixxer SF 250', 'V-Strom SX', 'V-Strom 800DE', 'GSX-8R', 'Katana', 'Hayabusa', 'Access 125', 'Avenis', 'Burgman Street'],
  'Triumph': ['Speed 400', 'Speed T4', 'Scrambler 400 X', 'Scrambler 400 XC', 'Thruxton 400', 'Trident 660', 'Daytona 660', 'Tiger Sport 660', 'Street Triple R', 'Street Triple RS', 'Speed Triple 1200', 'Speed Twin 900', 'Speed Twin 1200', 'Bonneville T100', 'Bonneville T120', 'Scrambler 900', 'Scrambler 1200', 'Tiger 900', 'Tiger 1200', 'Rocket 3'],
  'TVS': ['Sport', 'Radeon', 'Star City Plus', 'Raider 125', 'Apache RTR 160', 'Apache RTR 160 4V', 'Apache RTR 180', 'Apache RTR 200 4V', 'Apache RTR 310', 'Apache RR 310', 'Ronin', 'Jupiter', 'Ntorq 125'],
  'Yamaha': ['FZ-S', 'FZ-X', 'FZ 25', 'MT-15', 'R15 V4', 'R15S', 'R3', 'MT-03', 'R7', 'MT-09', 'Fascino 125', 'Ray ZR 125', 'Aerox 155'],
  'Yezdi': ['Roadster', 'Scrambler', 'Adventure'],
};

const byName = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });

/** Brands A-Z, each with its full current line-up (mostly the Indian market) sorted naturally. */
export const POPULAR_BIKES: Record<string, string[]> = Object.fromEntries(
  Object.keys(BIKE_MODELS).sort(byName).map(brand => [brand, [...BIKE_MODELS[brand]].sort(byName)]),
);
