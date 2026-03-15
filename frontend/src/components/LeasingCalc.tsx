import { useState, useMemo } from 'react';

const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL') + ' zł';
const fmtD = (n: number) => n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' zł';

// Generic PMT-based leasing calculator
// Default rate ~2.5%/year ≈ 0.00208/month (market average)
const DEFAULT_RATE = 0.00208;
const GAP_MONTHLY = 150; // Approximate GAP insurance netto/month

function calcLeasing(grossPrice: number, downPct: number, residPct: number, months: number) {
  const netPrice = grossPrice / 1.23;
  const down = netPrice * downPct / 100;
  const resid = netPrice * residPct / 100;
  const financed = netPrice - down;
  const r = DEFAULT_RATE;

  const pvResid = resid / Math.pow(1 + r, months);
  const annuityFactor = (1 - 1 / Math.pow(1 + r, months)) / r;
  const finMonthlyNet = (financed - pvResid) / annuityFactor;
  const monthlyNet = finMonthlyNet + GAP_MONTHLY;
  const totalNet = down + monthlyNet * months + resid;
  const sumPct = (totalNet / netPrice) * 100;

  return {
    netPrice, down, resid, financed, finMonthlyNet, monthlyNet,
    monthlyGross: monthlyNet * 1.23,
    downGross: down * 1.23,
    residGross: resid * 1.23,
    totalNet, sumPct,
  };
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
  color?: string;
}

function Slider({ label, value, min, max, step, unit, onChange, color = '#4d8aff' }: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: '#8090a8' }}>{label}</span>
        <span style={{ fontSize: 14, fontWeight: 700, color: '#e0e6f0', fontVariantNumeric: 'tabular-nums' }}>
          {value}{unit}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{
          width: '100%', height: 5, appearance: 'none',
          background: `linear-gradient(to right, ${color} ${pct}%, #2a3040 ${pct}%)`,
          borderRadius: 3, outline: 'none', cursor: 'pointer',
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#3a4558', marginTop: 2 }}>
        <span>{min}{unit}</span><span>{max}{unit}</span>
      </div>
    </div>
  );
}

interface LeasingCalcProps {
  brand: string;
  model: string;
  version: string;
  grossPrice: number;
  color?: string;
}

export default function LeasingCalc({ brand, model, version, grossPrice, color = '#4d8aff' }: LeasingCalcProps) {
  const [downPct, setDownPct] = useState(30);
  const [residPct, setResidPct] = useState(20);
  const [months, setMonths] = useState(36);

  const calc = useMemo(
    () => calcLeasing(grossPrice, downPct, residPct, months),
    [grossPrice, downPct, residPct, months]
  );

  return (
    <div style={{
      background: 'rgba(255,255,255,0.02)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: 14, padding: '16px 18px',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <span style={{ fontWeight: 800, color, fontSize: 15 }}>{brand}</span>
          <span style={{ color: '#8090a8', fontSize: 14, marginLeft: 5 }}>{model}</span>
          <span style={{ color: '#505868', fontSize: 12, marginLeft: 5 }}>{version}</span>
        </div>
        <div style={{ fontSize: 12, color: '#505868', background: 'rgba(255,255,255,0.04)', padding: '3px 10px', borderRadius: 6 }}>
          netto: {fmt(calc.netPrice)}
        </div>
      </div>

      <Slider label="Wpłata własna" value={downPct} min={0} max={45} step={1} unit="%" onChange={setDownPct} color={color} />
      <Slider label="Wartość wykupu" value={residPct} min={1} max={30} step={1} unit="%" onChange={setResidPct} color={color} />
      <Slider label="Liczba rat" value={months} min={24} max={60} step={1} unit=" mies." onChange={setMonths} color={color} />

      {/* Results */}
      <div style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 12, padding: '14px 16px', marginTop: 4 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
          {[
            { label: 'Wpłata (brutto)', val: fmt(calc.downGross) },
            { label: 'Wykup (brutto)', val: fmt(calc.residGross) },
            { label: 'Rata finans. (netto)', val: fmtD(calc.finMonthlyNet) },
            { label: 'Suma opłat', val: calc.sumPct.toFixed(1) + '%' },
          ].map((r, i) => (
            <div key={i}>
              <div style={{ fontSize: 10, color: '#505868', marginBottom: 1 }}>{r.label}</div>
              <div style={{ fontSize: 13, color: '#b0b8c8', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{r.val}</div>
            </div>
          ))}
        </div>

        <div style={{
          borderTop: `1px solid ${color}25`, paddingTop: 10,
          display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
        }}>
          <div>
            <div style={{ fontSize: 11, color: '#6878a0' }}>Rata miesięczna</div>
            <div style={{ fontSize: 10, color: '#505868' }}>(szacunkowa)</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 24, fontWeight: 800, color, fontVariantNumeric: 'tabular-nums' }}>
              {fmtD(calc.monthlyGross)}
            </div>
            <div style={{ fontSize: 11, color: '#505868' }}>({fmtD(calc.monthlyNet)} netto)</div>
          </div>
        </div>
      </div>

      <div style={{
        marginTop: 10, fontSize: 10, color: '#3a4558', lineHeight: 1.5,
        padding: '6px 0',
      }}>
        Kalkulator szacunkowy (stopa ~2,5%/rok + GAP ~150 zł/mies. netto). Rzeczywiste raty zależą od leasingodawcy.
      </div>
    </div>
  );
}
