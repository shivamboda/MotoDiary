import React, { useState, useRef, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { CurrencyFormatter } from '../utils/currencyFormatter';
import { OcrScanner } from '../utils/ocrScanner';
import type { ParsedReceipt } from '../utils/receiptParser';
import { PdfParser } from '../utils/pdfParser';
import { Fuel, Camera, FileText, Pencil } from 'lucide-react';
import { SwipeableRow } from '../components/SwipeableRow';
import { PageHeader } from '../components/PageHeader';
import { Fab } from '../components/Fab';
import { EmptyState } from '../components/EmptyState';
import { LineChart } from '../components/LineChart';
import { toInputDate } from '../components/fields';
import { useBackClose } from '../utils/backButton';
import { notify, askNumber, deleteWithUndo } from '../utils/feedback';
import { checkAndNotifyChainLube } from '../utils/notifications';
import { useBike } from '../hooks/useBike';

export function FuelLog() {
  const bike = useBike();
  const fuelLogs = useLiveQuery(() => db.fuelLogs.orderBy('date').reverse().toArray()) || [];
  
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  
  const [litres, setLitres] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [odometer, setOdometer] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [date, setDate] = useState(toInputDate(Date.now()));
  const [stationName, setStationName] = useState('');
  // Scanned values the user should double-check (cleared as soon as they edit that field).
  const [toCheck, setToCheck] = useState<string[]>([]);
  const checked = (field: string) => setToCheck(c => c.filter(f => f !== field));
  const checkClass = (field: string) => `form-input${toCheck.includes(field) ? ' needs-check' : ''}`;

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setToCheck([]);
    setStationName('');
    setLitres('');
    setTotalAmount('');
    setOdometer('');
    setUnitPrice('');
    setDate(toInputDate(Date.now()));
  };

  const handleEdit = (log: typeof fuelLogs[0]) => {
    setEditingId(log.id!);
    setLitres(log.litres.toString());
    setTotalAmount(log.totalAmount.toString());
    setOdometer(log.odometerReading.toString());
    setUnitPrice(log.costPerLitre.toString());
    setDate(new Date(log.date).toISOString().split('T')[0]);
    setStationName(log.stationName || '');
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  // Android back button closes the form instead of leaving the page.
  useBackClose(showForm, () => resetForm());

  // Start the receipt reader as soon as the form opens, so it's ready by the time a photo is taken.
  useEffect(() => { if (showForm) OcrScanner.preload(); }, [showForm]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  const calculateEfficiency = (currentOdo: number, currentLitres: number) => {
    const prevLog = fuelLogs.find(l => l.odometerReading < currentOdo && l.odometerReading > 0);
    if (prevLog) {
      const distance = currentOdo - prevLog.odometerReading;
      return distance / currentLitres;
    }
    
    // Fallback to the bike's starting odometer
    const initialOdo = bike?.startingOdometer ?? 0;
    {
      if (initialOdo > 0 && initialOdo < currentOdo) {
        const distance = currentOdo - initialOdo;
        return distance / currentLitres;
      }
    }
    
    return null;
  };

  const handleSave = async () => {
    let l = parseFloat(litres);
    const amt = parseFloat(totalAmount);
    const uPrice = parseFloat(unitPrice);
    const odo = parseFloat(odometer);

    // Auto-calculate litres if missing but amount and unit price exist
    if (!l && amt && uPrice) {
      l = amt / uPrice;
    }

    if (!amt || !odo || !l) {
      const parts = [!amt && "total amount", !l && "litres (or price per litre)", !odo && "odometer reading"].filter(Boolean) as string[];
      const missing = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
      notify(`Add the ${missing} to save this fill-up.`, { title: "Missing details", tone: "error" });
      return;
    }
    
    const efficiency = calculateEfficiency(odo, l);
    
    const fuelData = {
      date: new Date(date).getTime() || Date.now(),
      litres: Number(l.toFixed(2)),
      totalAmount: amt,
      odometerReading: odo,
      stationName: stationName.trim(),
      costPerLitre: uPrice || (amt / l),
      efficiency
    };

    if (editingId) {
      await db.fuelLogs.update(editingId, fuelData);
    } else {
      await db.fuelLogs.add(fuelData);
      // Check if new odometer crossed a chain lube milestone
      if (odo > 0) {
        const milestone = await checkAndNotifyChainLube(odo);
        if (milestone) {
          notify(`Your odometer passed ${milestone.toLocaleString()} km. Time to clean and lube the chain.`, { title: 'Chain lube due', tone: 'warning', duration: 7000 });
        }
      }
    }
    
    notify(editingId ? 'Fill-up updated' : 'Fill-up saved', { tone: 'success' });
    resetForm();
  };

  const handleDelete = async (id?: number) => {
    if (!id) return;
    if (editingId === id) resetForm();
    await deleteWithUndo(db.fuelLogs, id, 'Fill-up');
  };

  const handleScanReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    try {
      const url = URL.createObjectURL(file);
      const result = await OcrScanner.scanImage(url);
      URL.revokeObjectURL(url);
      applyReceipt(result);
    } catch (err) {
      console.error(err);
      notify('Something went wrong while scanning. Please enter the values manually.', { title: "Couldn't scan receipt", tone: 'error' });
    } finally {
      setIsScanning(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  /** Fill the form from a scanned photo or e-receipt PDF and tell the user what was found. */
  const applyReceipt = (result: ParsedReceipt & { uncertain?: string[] }) => {
    {
      setToCheck(result.uncertain ?? (result.consistent ? [] : ['amount', 'unitPrice', 'volume'].filter(f => result[f as 'amount'])));
      if (result.amount) setTotalAmount(result.amount);
      if (result.unitPrice) setUnitPrice(result.unitPrice);
      if (result.volume) setLitres(result.volume);
      if (result.date) setDate(result.date);
      if (result.stationName) setStationName(result.stationName);
      if (result.odometer && !odometer) setOdometer(result.odometer);

      const found = [
        result.amount && 'amount',
        result.volume && 'litres',
        result.unitPrice && 'price',
        result.date && 'date',
        result.stationName && 'station',
        result.odometer && 'odometer',
      ].filter(Boolean);
      if (found.length === 0) {
        notify('Try a sharper photo: flat, well lit, and filling the frame. Or enter the values manually.', { title: "Couldn't read this receipt", tone: 'error' });
      } else if (result.consistent && result.corrected?.length) {
        notify(`Found ${found.join(', ')}. A faint digit was corrected so amount, price and litres add up. Check the highlighted field.`, { title: 'Receipt read', tone: 'success' });
      } else if (result.consistent && !(result.uncertain?.length)) {
        notify(`Found ${found.join(', ')}. Amount, price and litres match up. Check, then save.`, { title: 'Receipt read', tone: 'success' });
      } else if (result.consistent) {
        notify(`Found ${found.join(', ')}. Please check the highlighted value${result.uncertain!.length > 1 ? 's' : ''}.`, { title: 'Receipt read', tone: 'success' });
      } else {
        notify(`Found ${found.join(', ')}. Some values may be off, so please check them before saving.`, { title: 'Receipt partly read', tone: 'warning' });
      }
    }
  };

  const handlePdfImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const result = await PdfParser.parse(file);

      if (result.kind === 'receipt') {
        // A single e-receipt: pre-fill the form so the user can add the odometer and save.
        setShowForm(true);
        applyReceipt(result.receipt);
        return;
      }
      if (result.kind === 'empty') {
        notify("It works with e-receipts and statements from fuel stations, fuel apps, fuel cards and banks. For a photo or scanned page, use Scan receipt instead.", { title: 'No fuel transactions found', tone: 'error' });
        return;
      }

      const transactions = result.transactions;
      // Rows without litres need a price per litre: use the latest one the user logged, or ask.
      let fallbackPrice: number | null = null;
      if (transactions.some(t => !t.volume && !t.rate)) {
        const latest = [...fuelLogs].sort((a, b) => b.date - a.date).find(l => l.costPerLitre > 0);
        if (latest) {
          fallbackPrice = latest.costPerLitre;
        } else {
          fallbackPrice = await askNumber({
            title: 'Fuel price per litre',
            message: `This statement doesn't show litres. Enter what fuel cost per litre (${CurrencyFormatter.symbol()}) so Moto Diary can estimate them.`,
            placeholder: 'e.g. 102.92',
            confirmLabel: 'Import',
          });
          if (!fallbackPrice) {
            notify('A fuel price is needed to estimate litres.', { title: 'Import cancelled' });
            return;
          }
        }
      }

      let added = 0;
      let skipped = 0;
      let estimated = 0;

      for (const t of transactions) {
        const when = new Date(`${t.date}T12:00:00`).getTime();
        const isDuplicate = fuelLogs.some(l =>
          new Date(l.date).toDateString() === new Date(when).toDateString() &&
          Math.abs(l.totalAmount - t.amount) < 0.01
        );
        if (isDuplicate) {
          skipped++;
          continue;
        }

        const price = t.rate ?? (t.volume ? t.amount / t.volume : fallbackPrice!);
        const litres = t.volume ?? t.amount / price;
        if (!t.volume && !t.rate) estimated++;

        await db.fuelLogs.add({
          date: when,
          litres: Number(litres.toFixed(2)),
          totalAmount: t.amount,
          odometerReading: 0, // not in statements; add it by editing the entry
          stationName: t.station,
          costPerLitre: Number(price.toFixed(2)),
        });
        added++;
      }

      notify(
        `Added ${added} fill-up${added === 1 ? '' : 's'}` +
        (skipped ? `, skipped ${skipped} already logged` : '') + '.' +
        (estimated ? ` Litres for ${estimated} estimated at ${CurrencyFormatter.formatWithDecimals(fallbackPrice!)}/L.` : ''),
        { title: 'Import complete', tone: added ? 'success' : 'info' }
      );
    } catch (err) {
      console.error(err);
      notify("This PDF couldn't be opened. It may be password-protected or damaged.", { title: 'Import failed', tone: 'error' });
    } finally {
      setIsImporting(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  // ----- summary -----
  const withMileage = [...fuelLogs].filter(l => l.efficiency).sort((a, b) => a.date - b.date);
  const recent = withMileage.slice(-5);
  const avgMileage = recent.length ? recent.reduce((a, l) => a + l.efficiency!, 0) / recent.length : null;
  const now = new Date();
  const monthSpend = fuelLogs
    .filter(l => { const d = new Date(l.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); })
    .reduce((a, l) => a + l.totalAmount, 0);
  const lastLog = fuelLogs[0];
  const daysSinceLast = lastLog ? Math.floor((Date.now() - lastLog.date) / 86_400_000) : null;
  const lastOdo = fuelLogs.find(l => l.odometerReading > 0)?.odometerReading;
  const trend = withMileage.slice(-8).map(l => ({
    label: new Date(l.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
    value: Number(l.efficiency!.toFixed(1)),
  }));

  return (
    <div className="animate-in" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <input type="file" accept="application/pdf" ref={pdfInputRef} style={{ display: 'none' }} onChange={handlePdfImport} />
      <PageHeader
        title="Fuel log"
        subtitle={fuelLogs.length ? `${fuelLogs.length} fill-up${fuelLogs.length === 1 ? '' : 's'}` : undefined}
        actions={
          <button className="icon-btn" onClick={() => pdfInputRef.current?.click()} disabled={isImporting} aria-label="Import PDF" title="Import PDF statement or e-receipt">
            {isImporting ? <span style={{ fontSize: '11px' }}>…</span> : <FileText size={20} />}
          </button>
        }
      />

      {fuelLogs.length > 0 && !showForm && (
        <div className="summary-card animate-in">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
            <div>
              <div className="summary-label">Avg mileage</div>
              <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', marginTop: '4px' }}>
                {avgMileage ? avgMileage.toFixed(1) : '—'} <span style={{ fontSize: '12px', color: 'var(--gold-accent)' }}>km/L</span>
              </div>
            </div>
            <div>
              <div className="summary-label">This month</div>
              <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', marginTop: '4px' }}>{CurrencyFormatter.format(monthSpend)}</div>
            </div>
            <div>
              <div className="summary-label">Last fill-up</div>
              <div style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', marginTop: '4px' }}>
                {daysSinceLast === null ? '—' : daysSinceLast === 0 ? 'Today' : `${daysSinceLast}d ago`}
              </div>
            </div>
          </div>
          {trend.length >= 2 && (
            <div style={{ marginTop: '16px', background: 'rgba(255,255,255,0.05)', borderRadius: '12px', padding: '8px' }}>
              <div className="summary-label" style={{ margin: '4px 0 0 4px' }}>Mileage trend</div>
              <LineChart points={trend} yAxisLabel="km/L" />
            </div>
          )}
        </div>
      )}

      {showForm && (
        <div className="card form-card animate-in">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <h3 style={{ fontSize: '20px', fontWeight: 700 }}>{editingId ? 'Edit fill-up' : 'New fill-up'}</h3>
            <input type="file" accept="image/*" capture="environment" ref={fileInputRef} style={{ display: 'none' }} onChange={handleScanReceipt} />
            <button
              className="btn-secondary"
              onClick={() => { OcrScanner.preload(); fileInputRef.current?.click(); }}
              disabled={isScanning}
              style={{ padding: '8px 14px', fontSize: '13px', flexShrink: 0 }}
            >
              {isScanning ? 'Scanning…' : <><Camera size={16} /> Scan receipt</>}
            </button>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Total amount ({CurrencyFormatter.symbol()}){toCheck.includes('amount') && <span className="check-tag">Check</span>}</label>
              <input type="number" inputMode="decimal" className={checkClass('amount')} placeholder="e.g. 500" value={totalAmount} onChange={e => { setTotalAmount(e.target.value); checked('amount'); }} />
            </div>
            <div className="form-group">
              <label className="form-label">Litres{toCheck.includes('volume') && <span className="check-tag">Check</span>}</label>
              <input type="number" inputMode="decimal" className={checkClass('volume')} placeholder={parseFloat(totalAmount) > 0 && parseFloat(unitPrice) > 0 ? (parseFloat(totalAmount) / parseFloat(unitPrice)).toFixed(2) : "e.g. 5.5"} value={litres} onChange={e => { setLitres(e.target.value); checked('volume'); }} />
            </div>
            <div className="form-group">
              <label className="form-label">Price per litre ({CurrencyFormatter.symbol()}){toCheck.includes('unitPrice') && <span className="check-tag">Check</span>}</label>
              <input type="number" inputMode="decimal" step="0.01" className={checkClass('unitPrice')} placeholder="e.g. 105.50" value={unitPrice} onChange={e => { setUnitPrice(e.target.value); checked('unitPrice'); }} />
            </div>
            <div className="form-group">
              <label className="form-label">Odometer (km)</label>
              <input type="number" inputMode="decimal" className="form-input" placeholder={lastOdo ? `Last: ${lastOdo}` : 'e.g. 2400'} value={odometer} onChange={e => setOdometer(e.target.value)} />
            </div>
            <div className="form-group full">
              <label className="form-label">Date</label>
              <input
                type="date"
                className="form-input"
                value={date}
                onChange={e => setDate(e.target.value)}
                max={toInputDate(Date.now())}
              />
            </div>
            <div className="form-group full">
              <label className="form-label">Station</label>
              <input type="text" className="form-input" placeholder="Optional, e.g. Indian Oil" value={stationName} onChange={e => setStationName(e.target.value)} />
            </div>
          </div>

          <div className="form-actions">
            <button className="btn-secondary" onClick={resetForm}>Cancel</button>
            <button className="btn-primary" onClick={handleSave}>{editingId ? 'Update' : 'Save'}</button>
          </div>
        </div>
      )}

      {fuelLogs.length === 0 && !showForm ? (
        <EmptyState
          icon={Fuel}
          title="No fill-ups yet"
          subtitle="Log your first fill-up, or scan the receipt and let Moto Diary read it for you. Mileage is worked out automatically."
          actionLabel="Add first fill-up"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} className="animate-in-delayed list-with-fab">
          {fuelLogs.map((log, idx) => (
            <SwipeableRow key={log.id} onDelete={() => handleDelete(log.id)} deleteConfirmMessage="Delete this fuel log?">
              <div className="card" style={{ padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', animationDelay: `${idx * 0.05}s`, borderRadius: 0, boxShadow: 'none', border: 'none' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', marginBottom: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '22px', fontWeight: 800, color: 'var(--gold-accent)', fontFamily: 'Outfit' }}>{CurrencyFormatter.format(log.totalAmount)}</span>
                    <span style={{ fontSize: '13px', color: 'var(--text-tertiary)', fontWeight: 500 }}>
                      {new Date(log.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                  <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{log.litres} L</span> @ {CurrencyFormatter.formatWithDecimals(log.costPerLitre)}/L
                    {log.stationName && <span style={{ color: 'var(--text-tertiary)' }}> · {log.stationName}</span>}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-tertiary)', display: 'flex', flexWrap: 'wrap', columnGap: '16px', rowGap: '4px' }}>
                    {log.odometerReading > 0 && (
                      <span style={{ whiteSpace: 'nowrap' }}>Odo <strong style={{ color: 'var(--text-primary)' }}>{log.odometerReading.toLocaleString()} km</strong></span>
                    )}
                    {log.efficiency && (
                      <span style={{ whiteSpace: 'nowrap' }}>Mileage <strong style={{ color: 'var(--gold-accent)' }}>{log.efficiency.toFixed(1)} km/L</strong></span>
                    )}
                  </div>
                </div>
                <button className="btn-ghost" onClick={() => handleEdit(log)} aria-label="Edit" style={{ color: 'var(--text-tertiary)', flexShrink: 0 }}>
                  <Pencil size={18} />
                </button>
              </div>
            </SwipeableRow>
          ))}
        </div>
      )}

      {!showForm && <Fab label="Add fuel" onClick={() => setShowForm(true)} />}
    </div>
  );
}
