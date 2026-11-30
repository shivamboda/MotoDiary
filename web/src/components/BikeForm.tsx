import { useState } from 'react';
import type { Bike } from '../db';
import { Field, TextInput, DateField, ColorPicker, toInputDate, BIKE_COLORS } from './fields';

export interface BikeFormValues {
  bike: Omit<Bike, 'id' | 'createdAt'>;
}

interface BikeFormProps {
  initial?: Partial<Bike>;
  submitLabel: string;
  onSubmit: (values: BikeFormValues) => void | Promise<void>;
  onCancel?: () => void;
}

const numOrNull = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Edit bike form (Settings). Uses the same fields as the first-run setup. */
export function BikeForm({ initial, submitLabel, onSubmit, onCancel }: BikeFormProps) {
  const [make, setMake] = useState(initial?.make ?? '');
  const [model, setModel] = useState(initial?.model ?? '');
  const [nickname, setNickname] = useState(initial?.nickname ?? '');
  const [purchaseDate, setPurchaseDate] = useState(initial?.purchaseDate ? toInputDate(initial.purchaseDate) : '');
  const [color, setColor] = useState(initial?.color ?? BIKE_COLORS[0].hex);
  const [price, setPrice] = useState(initial?.purchasePrice ? String(initial.purchasePrice) : '');
  const [odo, setOdo] = useState(initial?.startingOdometer ? String(initial.startingOdometer) : '');
  const [mileage, setMileage] = useState(initial?.expectedMileage ? String(initial.expectedMileage) : '');
  const [saving, setSaving] = useState(false);

  const canSubmit = !!make.trim() && !!model.trim() && !saving;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      await onSubmit({
        bike: {
          make: make.trim(),
          model: model.trim(),
          nickname: nickname.trim() || undefined,
          color,
          purchasePrice: numOrNull(price),
          purchaseDate: purchaseDate ? new Date(`${purchaseDate}T00:00:00`).getTime() : null,
          startingOdometer: numOrNull(odo),
          expectedMileage: numOrNull(mileage),
        },
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="form-grid" style={{ marginBottom: 0 }}>
        <Field label="Brand">
          <TextInput value={make} onChange={e => setMake(e.target.value)} placeholder="e.g. Royal Enfield" />
        </Field>
        <Field label="Model">
          <TextInput value={model} onChange={e => setModel(e.target.value)} placeholder="e.g. Hunter 350" />
        </Field>
      </div>
      <Field label="Nickname" optional>
        <TextInput value={nickname} onChange={e => setNickname(e.target.value)} placeholder="e.g. Ghost" maxLength={30} />
      </Field>
      <Field label="Colour">
        <ColorPicker value={color} onChange={setColor} />
      </Field>
      <div className="form-grid" style={{ marginBottom: 0 }}>
        <Field label="Odometer" optional>
          <TextInput type="number" inputMode="decimal" value={odo} onChange={e => setOdo(e.target.value)} placeholder="e.g. 4250" suffix="km" />
        </Field>
        <Field label="Mileage" optional>
          <TextInput type="number" inputMode="decimal" value={mileage} onChange={e => setMileage(e.target.value)} placeholder="e.g. 30" suffix="km/L" />
        </Field>
      </div>
      <Field label="Date of purchase" optional>
        <DateField value={purchaseDate} onChange={setPurchaseDate} />
      </Field>
      <Field label="Purchase price" optional>
        <TextInput type="number" inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} placeholder="e.g. 2,50,000" prefix="₹" />
      </Field>

      <div className="form-actions" style={{ marginTop: '4px' }}>
        {onCancel && <button type="button" className="btn-secondary" onClick={onCancel}>Cancel</button>}
        <button type="submit" className="btn-primary" disabled={!canSubmit} style={{ opacity: canSubmit ? 1 : 0.5 }}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
