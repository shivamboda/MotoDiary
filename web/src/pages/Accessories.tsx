import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, AccessoryCategory } from '../db';
import type { Accessory } from '../db';

const NO_ITEMS: Accessory[] = [];
import { CurrencyFormatter } from '../utils/currencyFormatter';
import { SwipeableRow } from '../components/SwipeableRow';
import { PageHeader } from '../components/PageHeader';
import { Fab } from '../components/Fab';
import { EmptyState } from '../components/EmptyState';
import { toInputDate } from '../components/fields';
import { useBackClose } from '../utils/backButton';
import { notify, deleteWithUndo } from '../utils/feedback';
import { Wrench, Shield, Armchair, Gauge, Zap, Luggage, Grid } from 'lucide-react';

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  [AccessoryCategory.PROTECTION]: <Shield size={20} color="#E8A020" />,
  [AccessoryCategory.COMFORT]: <Armchair size={20} color="#E8A020" />,
  [AccessoryCategory.PERFORMANCE]: <Gauge size={20} color="#E8A020" />,
  [AccessoryCategory.ELECTRICAL]: <Zap size={20} color="#E8A020" />,
  [AccessoryCategory.LUGGAGE]: <Luggage size={20} color="#E8A020" />,
  [AccessoryCategory.SERVICE]: <Wrench size={20} color="#2EC4B6" />,
  [AccessoryCategory.OTHER]: <Grid size={20} color="#E8A020" />,
};

export function Accessories() {
  const accessories = useLiveQuery(() => db.accessories.orderBy('date').reverse().toArray()) ?? NO_ITEMS;
  
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(toInputDate(Date.now()));
  const [category, setCategory] = useState<AccessoryCategory>(AccessoryCategory.OTHER);

  // Calculate stats
  const stats = useMemo(() => {
    let totalMods = 0;
    let totalService = 0;
    accessories.forEach(item => {
      if (item.category === AccessoryCategory.SERVICE) {
        totalService += item.amount;
      } else {
        totalMods += item.amount;
      }
    });
    const total = totalMods + totalService;
    const modsPercent = total > 0 ? (totalMods / total) * 100 : 0;
    const servicePercent = total > 0 ? (totalService / total) * 100 : 0;
    return { total, totalMods, totalService, modsPercent, servicePercent };
  }, [accessories]);

  const handleSave = async () => {
    if (!name || !amount) {
      notify('Add what it was and how much it cost to save this expense.', { title: 'Missing details', tone: 'error' });
      return;
    }
    
    await db.accessories.add({
      name,
      amount: parseFloat(amount),
      category,
      date: new Date(date).getTime() || Date.now()
    });
    
    notify('Expense saved', { tone: 'success' });
    resetForm();
  };

  const resetForm = () => {
    setShowForm(false);
    setName('');
    setAmount('');
    setDate(toInputDate(Date.now()));
    setCategory(AccessoryCategory.OTHER);
  };

  // Android back button closes the form instead of leaving the page.
  useBackClose(showForm, () => resetForm());

  // The swipe row already asked "Delete this expense?"
  const handleDelete = async (id?: number) => {
    if (id) await deleteWithUndo(db.accessories, id, 'Expense');
  };

  const label = (cat: string) => cat.charAt(0).toUpperCase() + cat.slice(1).toLowerCase();

  return (
    <div className="animate-in" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <style>{`
        .chip-scroll::-webkit-scrollbar { display: none; }
        .cat-chip {
          flex-shrink: 0;
          background: var(--pearl-white);
          color: var(--text-secondary);
          border: 1px solid var(--border-light);
          border-radius: 20px;
          padding: 8px 16px;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .cat-chip.selected {
          background: var(--gold-accent-light);
          color: var(--gold-accent);
          border-color: var(--gold-accent);
        }
        .gradient-bar {
          height: 8px;
          border-radius: 4px;
          display: flex;
          overflow: hidden;
          background-color: rgba(255, 255, 255, 0.12);
        }
      `}</style>

      <PageHeader title="Expenses" subtitle={accessories.length ? `${accessories.length} item${accessories.length === 1 ? '' : 's'}` : undefined} />

      {accessories.length > 0 && !showForm && (
        <div className="summary-card animate-in">
          <div className="summary-label">Total garage spend</div>
          <div style={{ fontSize: '28px', fontWeight: 700, fontFamily: 'Outfit, sans-serif', marginTop: '4px' }}>{CurrencyFormatter.format(stats.total)}</div>
          {stats.total > 0 && (
            <div style={{ marginTop: '16px' }}>
              <div className="gradient-bar">
                <div style={{ width: `${stats.modsPercent}%`, backgroundColor: '#E8A020', transition: 'width 0.5s ease-out' }} />
                <div style={{ width: `${stats.servicePercent}%`, backgroundColor: '#2EC4B6', transition: 'width 0.5s ease-out' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', fontSize: '13px', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#E8A020' }} />
                  <span style={{ color: '#E8A020', fontWeight: 600 }}>Accessories</span>
                  <span style={{ color: 'var(--feature-muted)' }}>{CurrencyFormatter.format(stats.totalMods)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#2EC4B6' }} />
                  <span style={{ color: '#2EC4B6', fontWeight: 600 }}>Service</span>
                  <span style={{ color: 'var(--feature-muted)' }}>{CurrencyFormatter.format(stats.totalService)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {showForm && (
        <div className="card form-card animate-in">
          <h3 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '20px' }}>New expense</h3>
          <div className="form-grid">
            <div className="form-group full">
              <label className="form-label">Item or service</label>
              <input type="text" className="form-input" placeholder="e.g. Crash guard, 1st service" value={name} onChange={e => setName(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Amount ({CurrencyFormatter.symbol()})</label>
              <input type="number" inputMode="decimal" className="form-input" placeholder="e.g. 4500" value={amount} onChange={e => setAmount(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Date</label>
              <input type="date" className="form-input" value={date} onChange={e => setDate(e.target.value)} max={toInputDate(Date.now())} />
            </div>
            <div className="form-group full">
              <label className="form-label">Category</label>
              <div className="chip-scroll" style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
                {Object.values(AccessoryCategory).map(cat => (
                  <button key={cat} className={`cat-chip ${category === cat ? 'selected' : ''}`} onClick={() => setCategory(cat as AccessoryCategory)}>
                    {label(cat)}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="form-actions">
            <button className="btn-secondary" onClick={resetForm}>Cancel</button>
            <button className="btn-primary" onClick={handleSave}>Save</button>
          </div>
        </div>
      )}

      {accessories.length === 0 && !showForm ? (
        <EmptyState
          icon={Wrench}
          title="No expenses yet"
          subtitle="Add accessories you've fitted and services you've paid for, to see what your bike really costs."
          actionLabel="Add first expense"
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} className="animate-in-delayed list-with-fab">
          {accessories.map((item, idx) => {
            const isService = item.category === AccessoryCategory.SERVICE;
            const themeColor = isService ? '#2EC4B6' : '#E8A020';
            const themeBg = isService ? 'rgba(46, 196, 182, 0.12)' : 'var(--gold-accent-light)';
            return (
              <SwipeableRow key={item.id} onDelete={() => handleDelete(item.id)} deleteConfirmMessage="Delete this expense?">
                <div
                  className="card"
                  style={{
                    padding: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    borderLeft: `4px solid ${themeColor}`,
                    borderTop: 'none', borderRight: 'none', borderBottom: 'none',
                    animationDelay: `${idx * 0.05}s`,
                    borderRadius: 0,
                    boxShadow: 'none',
                  }}
                >
                  <div style={{ width: '44px', height: '44px', borderRadius: '12px', backgroundColor: themeBg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    {CATEGORY_ICONS[item.category] || <Grid size={20} color={themeColor} />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', margin: 0 }}>
                      {item.name}
                    </h3>
                    <div style={{ fontSize: '13px', color: 'var(--text-tertiary)', fontWeight: 500, marginTop: '2px' }}>
                      {label(item.category)} · {new Date(item.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </div>
                  </div>
                  <span style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'Outfit, sans-serif', flexShrink: 0, paddingRight: '4px' }}>
                    {CurrencyFormatter.format(item.amount)}
                  </span>
                </div>
              </SwipeableRow>
            );
          })}
        </div>
      )}

      {!showForm && <Fab label="Add expense" onClick={() => setShowForm(true)} />}
    </div>
  );
}
