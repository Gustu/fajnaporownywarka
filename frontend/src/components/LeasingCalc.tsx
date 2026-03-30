import { useState, useMemo } from 'react';

const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL') + ' zł';
const fmtD = (n: number) => n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' zł';

const DEFAULT_RATE = 0.00208;
const GAP_MONTHLY = 150;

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

function Slider({ label, value, min, max, step, unit, onChange, color = 'var(--color-teal-700)' }: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="mb-4">
      <div className="flex justify-between mb-1">
        <span className="text-[13px] text-sand-500 font-medium">{label}</span>
        <span className="text-sm font-bold text-sand-700 tabular-nums font-mono">
          {value}{unit}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full"
        style={{
          background: `linear-gradient(to right, ${color} ${pct}%, var(--color-sand-200) ${pct}%)`,
        }}
      />
      <div className="flex justify-between text-[10px] text-sand-400 mt-0.5">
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

export default function LeasingCalc({ brand, model, version, grossPrice, color = 'var(--color-teal-700)' }: LeasingCalcProps) {
  const [downPct, setDownPct] = useState(30);
  const [residPct, setResidPct] = useState(20);
  const [months, setMonths] = useState(36);

  const calc = useMemo(
    () => calcLeasing(grossPrice, downPct, residPct, months),
    [grossPrice, downPct, residPct, months]
  );

  return (
    <div className="bg-white border border-sand-300 rounded-2xl p-5 shadow-sm">
      <div className="flex justify-between items-center mb-4">
        <div>
          <span className="font-extrabold text-[15px]" style={{ color }}>{brand}</span>
          <span className="text-sand-600 text-sm ml-1">{model}</span>
          <span className="text-sand-500 text-xs ml-1">{version}</span>
        </div>
        <div className="text-xs text-sand-500 bg-sand-100 px-2.5 py-1 rounded-md font-mono font-medium">
          netto: {fmt(calc.netPrice)}
        </div>
      </div>

      <Slider label="Wpłata własna" value={downPct} min={0} max={45} step={1} unit="%" onChange={setDownPct} color={color} />
      <Slider label="Wartość wykupu" value={residPct} min={1} max={30} step={1} unit="%" onChange={setResidPct} color={color} />
      <Slider label="Liczba rat" value={months} min={24} max={60} step={1} unit=" mies." onChange={setMonths} color={color} />

      {/* Results */}
      <div className="bg-sand-100 rounded-xl p-4 mt-1 border border-sand-200">
        <div className="grid grid-cols-2 gap-3 mb-3.5">
          {[
            { label: 'Wpłata (brutto)', val: fmt(calc.downGross) },
            { label: 'Wykup (brutto)', val: fmt(calc.residGross) },
            { label: 'Rata finans. (netto)', val: fmtD(calc.finMonthlyNet) },
            { label: 'Suma opłat', val: calc.sumPct.toFixed(1) + '%' },
          ].map((r, i) => (
            <div key={i}>
              <div className="text-[10px] text-sand-400 mb-0.5 font-mono uppercase">{r.label}</div>
              <div className="text-sm text-sand-600 font-semibold tabular-nums">{r.val}</div>
            </div>
          ))}
        </div>

        <div className="border-t border-sand-300 pt-3 flex justify-between items-baseline">
          <div>
            <div className="text-xs text-sand-500 font-semibold">Rata miesięczna</div>
            <div className="text-[10px] text-sand-400">(szacunkowa)</div>
          </div>
          <div className="text-right">
            <div className="text-[26px] font-extrabold tabular-nums" style={{ color }}>
              {fmtD(calc.monthlyGross)}
            </div>
            <div className="text-[11px] text-sand-500 font-mono">({fmtD(calc.monthlyNet)} netto)</div>
          </div>
        </div>
      </div>

      <div className="mt-3 text-[11px] text-sand-400 leading-relaxed">
        Kalkulator szacunkowy (stopa ~2,5%/rok + GAP ~150 zł/mies. netto). Rzeczywiste raty zależą od leasingodawcy.
      </div>
    </div>
  );
}
