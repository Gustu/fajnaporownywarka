import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { fetchComparison } from '../api/client';
import type { CarReport } from '../types/car';
import LeasingCalc from '../components/LeasingCalc';

const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL') + ' zł';

const SPEC_KEYS: Array<{ l: string; k: keyof CarReport['specs'] | null }> = [
  { l: 'Cena finalna', k: null },
  { l: 'Moc', k: 'power' },
  { l: 'Moment obr.', k: 'torque' },
  { l: '0-100 km/h', k: 'accel' },
  { l: 'V-max', k: 'vmax' },
  { l: 'Spalanie śr.', k: 'fuel' },
  { l: 'CO₂', k: 'co2' },
  { l: 'Bagażnik', k: 'trunk' },
  { l: 'Bagażnik max', k: 'trunkMax' },
  { l: 'Długość', k: 'length' },
  { l: 'Szerokość', k: 'width' },
  { l: 'Wysokość', k: 'height' },
  { l: 'Rozstaw osi', k: 'wheelbase' },
  { l: 'Masa', k: 'weight' },
  { l: 'Zbiornik', k: 'tank' },
  { l: 'Śr. zawracania', k: 'turning' },
  { l: 'Napęd', k: 'drive' },
  { l: 'Skrzynia', k: 'gearbox' },
  { l: 'Felgi', k: 'wheels' },
  { l: 'Miejsca', k: 'seats' },
  { l: 'Gwarancja', k: 'warranty' },
  { l: 'Limit gwar.', k: 'warLimit' },
];

const CRITERIA = [
  { id: 'price', label: 'Cena / rabat', icon: '💰', dw: 5 },
  { id: 'perf', label: 'Osiągi', icon: '⚡', dw: 3 },
  { id: 'pract', label: 'Praktyczność', icon: '📦', dw: 5 },
  { id: 'comfort', label: 'Komfort / wypos.', icon: '🛋️', dw: 4 },
  { id: 'prestige', label: 'Prestiż', icon: '✨', dw: 3 },
  { id: 'leasing', label: 'Leasing', icon: '📊', dw: 4 },
];

function autoScore(car1: CarReport, car2: CarReport) {
  const p1 = car1.pricing.asConfigured || car1.pricing.basePrice;
  const p2 = car2.pricing.asConfigured || car2.pricing.basePrice;
  const parseNum = (s: string) => parseFloat(s.replace(/[^\d,.-]/g, '').replace(',', '.')) || 0;

  return {
    car1: {
      price: p1 < p2 ? 8 : p1 === p2 ? 5 : 4,
      perf: parseNum(car1.specs.accel) < parseNum(car2.specs.accel) ? 7.5 : 6.5,
      pract: parseNum(car1.specs.trunk) > parseNum(car2.specs.trunk) ? 8 : 6.5,
      comfort: car1.equipment.standard.length > car2.equipment.standard.length ? 8 : 6,
      prestige: car1.equipment.highlights.length > car2.equipment.highlights.length ? 7.5 : 6,
      leasing: p1 < p2 ? 7 : 6,
    },
    car2: {
      price: p2 < p1 ? 8 : p2 === p1 ? 5 : 4,
      perf: parseNum(car2.specs.accel) < parseNum(car1.specs.accel) ? 7.5 : 6.5,
      pract: parseNum(car2.specs.trunk) > parseNum(car1.specs.trunk) ? 8 : 6.5,
      comfort: car2.equipment.standard.length > car1.equipment.standard.length ? 8 : 6,
      prestige: car2.equipment.highlights.length > car1.equipment.highlights.length ? 7.5 : 6,
      leasing: p2 < p1 ? 7 : 6,
    },
  };
}

export default function Compare() {
  const params = useParams();
  const [cars, setCars] = useState<[CarReport, CarReport] | null>(null);
  const [tab, setTab] = useState<'overview' | 'specs' | 'equip' | 'leasing' | 'decide'>('overview');
  const [weights, setWeights] = useState<Record<string, number>>(
    Object.fromEntries(CRITERIA.map(c => [c.id, c.dw]))
  );

  const slug1 = params.slug1 || '';
  const slug2 = params.slug2 || '';

  useEffect(() => {
    if (!slug1 || !slug2) return;
    fetchComparison(slug1, slug2).then((data: { cars: [CarReport, CarReport] } | null) => {
      if (data) setCars(data.cars);
    });
  }, [slug1, slug2]);

  const scores = useMemo(() => {
    if (!cars) return null;
    return autoScore(cars[0], cars[1]);
  }, [cars]);

  if (!cars || !scores) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sand-50">
        <div className="animate-pulse-custom text-teal-700 font-body">Ładowanie porównania...</div>
      </div>
    );
  }

  const [car1, car2] = cars;
  const carColors = ['text-forest-600', 'text-ocean-600'];
  const carBgs = ['bg-forest-100', 'bg-ocean-100'];
  const carColorHex = ['#2A7D5F', '#2563EB'];

  const score = (carIdx: 0 | 1) => {
    const s = carIdx === 0 ? scores.car1 : scores.car2;
    let t = 0, m = 0;
    CRITERIA.forEach(c => {
      t += (s as Record<string, number>)[c.id] * weights[c.id];
      m += 10 * weights[c.id];
    });
    return { t, m };
  };

  const s1 = score(0), s2 = score(1);
  const winner: number = s1.t > s2.t ? 0 : s1.t < s2.t ? 1 : -1;

  const tabs = [
    { id: 'overview' as const, l: 'Oferty' },
    { id: 'specs' as const, l: 'Dane' },
    { id: 'equip' as const, l: 'Wyposażenie' },
    { id: 'leasing' as const, l: 'Leasing' },
    { id: 'decide' as const, l: 'Decyduj!' },
  ];

  return (
    <div className="min-h-screen bg-sand-50 text-sand-700 pb-10">
      {/* Header */}
      <div className="bg-white border-b border-sand-300 px-4 pt-4 pb-5">
        <div className="max-w-[640px] mx-auto">
          <Link to="/" className="text-xs text-teal-700 mb-3 inline-flex items-center gap-1 font-semibold hover:text-teal-600">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M8 3L4 7L8 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            fajnaporownywarka.pl
          </Link>
          <div className="flex justify-center items-center gap-4 flex-wrap">
            <div className="text-right">
              <div className={`font-display text-xl ${carColors[0]}`}>{car1.brand} <span className="italic">{car1.model}</span></div>
              <div className="text-xs text-sand-500">{car1.version}</div>
            </div>
            <div className="w-10 h-10 rounded-full bg-sand-200 flex items-center justify-center font-black text-xs text-sand-500 shrink-0 border-2 border-sand-300 font-mono">
              VS
            </div>
            <div className="text-left">
              <div className={`font-display text-xl ${carColors[1]}`}>{car2.brand} <span className="italic">{car2.model}</span></div>
              <div className="text-xs text-sand-500">{car2.version}</div>
            </div>
          </div>
          <div className="font-mono text-[11px] text-sand-400 mt-1.5 text-center">
            {car1.engine} vs {car2.engine}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex justify-center gap-0.5 px-1.5 py-2.5 sticky top-0 bg-sand-50 z-10 border-b border-sand-200 overflow-x-auto">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg border-none text-[13px] cursor-pointer font-body whitespace-nowrap transition-all ${
              tab === t.id
                ? 'bg-teal-700 text-white font-bold'
                : 'text-sand-500 font-medium hover:bg-sand-200'
            }`}
          >{t.l}</button>
        ))}
      </div>

      <div className="max-w-[640px] mx-auto px-4">

        {/* Overview */}
        {tab === 'overview' && (
          <div className="animate-fadeUp">
            <div className="grid grid-cols-2 gap-2.5 mt-4">
              {cars.map((car, idx) => {
                const p = car.pricing;
                const price = p.asConfigured || p.basePrice;
                return (
                  <div key={car.slug} className={`${carBgs[idx]} border border-sand-300 rounded-2xl p-4`}>
                    <div className={`text-xs ${carColors[idx]} font-bold`}>{car.brand} {car.model}</div>
                    <div className="text-[11px] text-sand-500 mb-2.5">{car.version}</div>
                    <div className="text-xs text-sand-500">
                      <div className="flex justify-between mb-0.5">
                        <span>Katalogowa:</span><span className="text-sand-600">{fmt(p.basePrice)}</span>
                      </div>
                    </div>
                    <div className="border-t border-sand-300 pt-2 mt-1 flex justify-between items-baseline">
                      <span className="text-[10px] text-sand-500 font-bold font-mono uppercase">Finalna</span>
                      <span className="text-xl font-extrabold text-sand-700">{fmt(price)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Price difference */}
            {(() => {
              const p1 = car1.pricing.asConfigured || car1.pricing.basePrice;
              const p2 = car2.pricing.asConfigured || car2.pricing.basePrice;
              const diff = Math.abs(p1 - p2);
              const cheaper = p1 < p2 ? 0 : 1;
              return (
                <div className={`mt-3 py-3 px-4 rounded-xl text-center ${carBgs[cheaper]} border border-sand-300`}>
                  <div className={`text-[13px] ${carColors[cheaper]} font-bold`}>
                    {cars[cheaper].brand} {cars[cheaper].model} tańszy o {fmt(diff)}
                  </div>
                </div>
              );
            })()}

            {/* Pros/Cons */}
            {cars.map((car, idx) => (
              <div key={car.slug} className="mt-3 rounded-xl border border-sand-300 overflow-hidden bg-white">
                <div className={`px-3.5 py-2.5 border-b border-sand-200 flex justify-between ${carBgs[idx]}`}>
                  <span className={`font-bold ${carColors[idx]} text-[13px]`}>{car.brand} {car.model}</span>
                  <span className="text-sand-500 text-xs">{fmt(car.pricing.asConfigured || car.pricing.basePrice)}</span>
                </div>
                <div className="grid grid-cols-2">
                  {[
                    { items: car.analysis.pros, tc: 'text-forest-600', lbl: 'Zalety', s: '✓' },
                    { items: car.analysis.cons, tc: 'text-rose-600', lbl: 'Wady', s: '✗' },
                  ].map(({ items, tc, lbl, s }, pIdx) => (
                    <div key={lbl} className={`p-3 ${pIdx === 0 ? 'border-r border-sand-200' : ''}`}>
                      <div className={`text-[10px] uppercase tracking-widest ${tc} font-extrabold mb-1.5 font-mono`}>{lbl}</div>
                      {items.map((p, i) => (
                        <div key={i} className="text-[11px] text-sand-600 py-0.5 leading-snug flex gap-1">
                          <span className={`${tc} shrink-0 font-bold`}>{s}</span>{p}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Specs */}
        {tab === 'specs' && (
          <div className="animate-fadeUp">
            <div className="mt-4 bg-white rounded-2xl border border-sand-300 overflow-hidden shadow-sm">
              <div className="grid grid-cols-[1fr_2fr_1fr] px-3.5 py-2.5 border-b border-sand-300 bg-sand-100">
                <div className={`text-right font-extrabold text-[11px] font-mono ${carColors[0]}`}>{car1.brand}</div>
                <div className="text-center text-[10px] text-sand-400 font-mono uppercase">Parametr</div>
                <div className={`text-left font-extrabold text-[11px] font-mono ${carColors[1]}`}>{car2.brand}</div>
              </div>
              {SPEC_KEYS.map((s, i) => {
                const v1 = s.k ? car1.specs[s.k] : fmt(car1.pricing.asConfigured || car1.pricing.basePrice);
                const v2 = s.k ? car2.specs[s.k] : fmt(car2.pricing.asConfigured || car2.pricing.basePrice);
                return (
                  <div key={i} className={`grid grid-cols-[1fr_2fr_1fr] px-3.5 py-2 border-b border-sand-200 last:border-none text-[13px] items-center ${i % 2 === 1 ? 'bg-sand-100' : ''}`}>
                    <div className="text-right text-sand-600 tabular-nums">{v1}</div>
                    <div className="text-center text-sand-500 text-[11px] uppercase tracking-wide font-semibold">{s.l}</div>
                    <div className="text-left text-sand-600 tabular-nums">{v2}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Equipment */}
        {tab === 'equip' && (
          <div className="animate-fadeUp">
            {cars.map((car, idx) => (
              <div key={car.slug} className={`mt-3.5 p-3.5 rounded-xl ${carBgs[idx]} border border-sand-300`}>
                <div className={`text-[10px] font-extrabold ${carColors[idx]} mb-2 uppercase tracking-widest font-mono`}>
                  Wyróżniki — {car.brand} {car.model}
                </div>
                <div className="flex flex-wrap gap-1">
                  {car.equipment.highlights.map(t => (
                    <span key={t} className={`text-[11px] px-2.5 py-1 rounded-md bg-white/70 ${carColors[idx]} border border-sand-300 font-semibold`}>
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}

            {(() => {
              const set1 = new Set(car1.equipment.standard);
              const common = car2.equipment.standard.filter(e => set1.has(e));
              if (common.length === 0) return null;
              return (
                <div className="mt-2.5 p-3.5 rounded-xl bg-white border border-sand-300">
                  <div className="text-[10px] font-extrabold text-sand-400 mb-2 uppercase tracking-widest font-mono">Wspólne</div>
                  <div className="flex flex-wrap gap-1">
                    {common.map(t => (
                      <span key={t} className="text-[11px] px-2.5 py-1 rounded-md bg-sand-100 text-sand-600 border border-sand-200 font-medium">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Leasing */}
        {tab === 'leasing' && (
          <div className="animate-fadeUp mt-4 flex flex-col gap-3">
            {cars.map((car, idx) => (
              <LeasingCalc
                key={car.slug}
                brand={car.brand}
                model={car.model}
                version={car.version}
                grossPrice={car.pricing.asConfigured || car.pricing.basePrice}
                color={carColorHex[idx]}
              />
            ))}
          </div>
        )}

        {/* Decide */}
        {tab === 'decide' && (
          <div className="animate-fadeUp">
            <div className="text-center pt-4 pb-1.5 text-sm text-sand-500">Ustaw priorytety</div>
            <div className="bg-white rounded-2xl border border-sand-300 px-4 py-4 mt-2 shadow-sm">
              {CRITERIA.map(c => (
                <div key={c.id} className="flex items-center gap-2.5 py-1.5">
                  <span className="text-[17px] w-6 text-center">{c.icon}</span>
                  <div className="flex-1">
                    <div className="flex justify-between mb-0.5 text-[13px] text-sand-600">
                      <span className="font-semibold">{c.label}</span>
                      <span className="text-sand-400 text-[11px] font-mono">
                        {weights[c.id] <= 2 ? 'mało' : weights[c.id] <= 5 ? 'ważne' : weights[c.id] <= 8 ? 'bardzo' : 'kluczowe'}
                      </span>
                    </div>
                    <input type="range" min={1} max={10} value={weights[c.id]}
                      onChange={e => setWeights(w => ({ ...w, [c.id]: +e.target.value }))}
                      className="w-full"
                      style={{
                        background: `linear-gradient(to right, var(--color-teal-700) ${(weights[c.id] - 1) / 9 * 100}%, var(--color-sand-200) ${(weights[c.id] - 1) / 9 * 100}%)`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Scores */}
            <div className="mt-3.5 flex flex-col gap-2">
              {[0, 1].map(idx => {
                const r = idx === 0 ? s1 : s2;
                const car = cars[idx];
                const isW = winner === idx;
                return (
                  <div key={car.slug} className={`px-4 py-3.5 rounded-xl ${isW ? carBgs[idx] + ' border-2' : 'bg-white border border-sand-300'}`}
                    style={isW ? { borderColor: carColorHex[idx] } : undefined}
                  >
                    <div className="flex justify-between items-baseline mb-1.5">
                      <div>
                        <span className={`font-extrabold text-sm ${carColors[idx]}`}>{car.brand}</span>
                        <span className="text-sand-600 text-[13px] ml-1">{car.model}</span>
                      </div>
                      <div className="text-xl font-extrabold" style={{ color: isW ? carColorHex[idx] : 'var(--color-sand-400)' }}>
                        {r.t.toFixed(1)}<span className="text-[11px] font-normal text-sand-400"> pkt</span>
                      </div>
                    </div>
                    <div className="h-1.5 rounded-sm bg-sand-200 overflow-hidden">
                      <div className="h-full rounded-sm transition-[width] duration-500 ease-out"
                        style={{
                          width: `${r.t / r.m * 100}%`,
                          background: isW ? carColorHex[idx] : 'var(--color-sand-400)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Winner */}
            <div className={`mt-3.5 py-5 px-4 rounded-2xl text-center border-2 ${winner === -1 ? 'bg-white border-sand-300' : carBgs[winner === -1 ? 0 : winner]}`}
              style={winner !== -1 ? { borderColor: carColorHex[winner] } : undefined}
            >
              {winner === -1 ? (
                <>
                  <div className="text-3xl">⚖️</div>
                  <div className="font-extrabold text-lg text-sand-700">Remis!</div>
                </>
              ) : (
                <>
                  <div className="text-3xl">🏆</div>
                  <div className={`font-display text-xl ${carColors[winner]}`}>
                    {cars[winner].brand} <span className="italic">{cars[winner].model}</span>
                  </div>
                  <div className="text-xs text-sand-500 mt-1">
                    +{Math.abs(s1.t - s2.t).toFixed(1)} pkt przewagi
                  </div>
                </>
              )}
            </div>

            {/* Per-criterion breakdown */}
            <div className="mt-3.5 bg-white rounded-xl border border-sand-300 px-3.5 py-3 shadow-sm">
              {CRITERIA.map((c, i) => {
                const ks = (scores.car1 as Record<string, number>)[c.id] * weights[c.id];
                const ts = (scores.car2 as Record<string, number>)[c.id] * weights[c.id];
                const cw = ks > ts ? 0 : ks < ts ? 1 : -1;
                return (
                  <div key={c.id} className={`grid grid-cols-[50px_1fr_50px] items-center py-1.5 text-xs ${i < CRITERIA.length - 1 ? 'border-b border-sand-200' : ''}`}>
                    <div className={`text-right tabular-nums ${cw === 0 ? carColors[0] + ' font-extrabold' : 'text-sand-400'}`}>{ks.toFixed(1)}</div>
                    <div className="text-center text-sand-500 text-xs">{c.icon} {c.label}</div>
                    <div className={`text-left tabular-nums ${cw === 1 ? carColors[1] + ' font-extrabold' : 'text-sand-400'}`}>{ts.toFixed(1)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Share */}
        <div className="mt-7 text-center">
          <button
            onClick={() => navigator.clipboard.writeText(window.location.href)}
            className="bg-white border border-sand-300 rounded-xl text-sand-500 text-xs px-6 py-2.5 cursor-pointer font-body font-semibold hover:border-teal-700 transition-colors"
          >
            Skopiuj link do porównania
          </button>
        </div>
      </div>
    </div>
  );
}
