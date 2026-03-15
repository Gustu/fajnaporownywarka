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

// Simple auto-scoring based on specs comparison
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

  // Parse slugs from URL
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
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ animation: 'pulse 1s infinite', color: '#4d8aff' }}>Ładowanie porównania...</div>
      </div>
    );
  }

  const [car1, car2] = cars;
  const colors = ['#78c850', '#4d8aff'];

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
    <div style={{ minHeight: '100vh', background: '#0d1117', color: '#e0e6f0', paddingBottom: 40 }}>
      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, #0d1117, #141d2b, #0d1117)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        padding: '16px',
      }}>
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          <Link to="/" style={{ fontSize: 12, color: '#4d8aff', marginBottom: 10, display: 'inline-block' }}>
            ← fajnaporownywarka.pl
          </Link>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 800, fontSize: 18, color: colors[0] }}>{car1.brand}</div>
              <div style={{ fontSize: 12, color: '#6878a0' }}>{car1.model} {car1.version}</div>
            </div>
            <div style={{
              width: 40, height: 40, borderRadius: '50%',
              background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 900, fontSize: 13, color: '#fff', flexShrink: 0,
            }}>VS</div>
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontWeight: 800, fontSize: 18, color: colors[1] }}>{car2.brand}</div>
              <div style={{ fontSize: 12, color: '#6878a0' }}>{car2.model} {car2.version}</div>
            </div>
          </div>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: 11, color: '#3a4558', marginTop: 6, textAlign: 'center' }}>
            {car1.engine} vs {car2.engine}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex', justifyContent: 'center', gap: 2, padding: '10px 6px',
        position: 'sticky', top: 0, background: '#0d1117', zIndex: 10,
        borderBottom: '1px solid rgba(255,255,255,0.04)', overflowX: 'auto',
      }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            padding: '7px 13px', borderRadius: 7, border: 'none',
            background: tab === t.id ? 'rgba(77,138,255,0.14)' : 'transparent',
            color: tab === t.id ? '#4d8aff' : '#6878a0',
            fontWeight: tab === t.id ? 700 : 500, fontSize: 13,
            cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
          }}>{t.l}</button>
        ))}
      </div>

      <div style={{ maxWidth: 640, margin: '0 auto', padding: '0 14px' }}>

        {/* Overview */}
        {tab === 'overview' && (
          <div style={{ animation: 'fadeUp 0.3s ease' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
              {cars.map((car, idx) => {
                const p = car.pricing;
                const price = p.asConfigured || p.basePrice;
                return (
                  <div key={car.slug} style={{
                    background: `rgba(${idx === 0 ? '120,200,80' : '77,138,255'},0.06)`,
                    border: `1px solid ${colors[idx]}30`,
                    borderRadius: 14, padding: '14px 12px',
                  }}>
                    <div style={{ fontSize: 11, color: colors[idx], fontWeight: 700 }}>{car.brand} {car.model}</div>
                    <div style={{ fontSize: 11, color: '#6878a0', marginBottom: 8 }}>{car.version}</div>
                    <div style={{ fontSize: 11, color: '#505868' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
                        <span>Katalogowa:</span><span style={{ color: '#8090a8' }}>{fmt(p.basePrice)}</span>
                      </div>
                    </div>
                    <div style={{ borderTop: `1px solid ${colors[idx]}30`, paddingTop: 7, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontSize: 10, color: '#6878a0', fontWeight: 600 }}>FINALNA</span>
                      <span style={{ fontSize: 19, fontWeight: 800 }}>{fmt(price)}</span>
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
                <div style={{
                  marginTop: 14, padding: '12px 16px', borderRadius: 12, textAlign: 'center',
                  background: `rgba(${cheaper === 0 ? '120,200,80' : '77,138,255'},0.07)`,
                  border: `1px solid ${colors[cheaper]}20`,
                }}>
                  <div style={{ fontSize: 13, color: colors[cheaper], fontWeight: 700 }}>
                    {cars[cheaper].brand} {cars[cheaper].model} tańszy o {fmt(diff)}
                  </div>
                </div>
              );
            })()}

            {/* Pros/Cons for each */}
            {cars.map((car, idx) => (
              <div key={car.slug} style={{
                marginTop: 12, borderRadius: 12,
                border: `1px solid ${colors[idx]}15`,
                overflow: 'hidden',
              }}>
                <div style={{ padding: '10px 14px', borderBottom: `1px solid ${colors[idx]}10`, display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 700, color: colors[idx], fontSize: 13 }}>{car.brand} {car.model}</span>
                  <span style={{ color: '#6878a0', fontSize: 12 }}>{fmt(car.pricing.asConfigured || car.pricing.basePrice)}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
                  {[
                    { items: car.analysis.pros, tc: '#78c850', lbl: 'Zalety', s: '✓' },
                    { items: car.analysis.cons, tc: '#e05050', lbl: 'Wady', s: '✗' },
                  ].map(({ items, tc, lbl, s }, pIdx) => (
                    <div key={lbl} style={{ padding: '10px 12px', borderRight: pIdx === 0 ? '1px solid rgba(255,255,255,0.03)' : 'none' }}>
                      <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.1em', color: tc, fontWeight: 700, marginBottom: 6 }}>{lbl}</div>
                      {items.map((p, i) => (
                        <div key={i} style={{ fontSize: 11, color: '#b0b8c8', padding: '2px 0', lineHeight: 1.35, display: 'flex', gap: 4 }}>
                          <span style={{ color: tc, flexShrink: 0 }}>{s}</span>{p}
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
          <div style={{ animation: 'fadeUp 0.3s ease' }}>
            <div style={{
              marginTop: 16, background: 'rgba(255,255,255,0.02)',
              borderRadius: 14, border: '1px solid rgba(255,255,255,0.05)', overflow: 'hidden',
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 1fr', padding: '9px 14px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)' }}>
                <div style={{ textAlign: 'right', fontWeight: 800, fontSize: 11, color: colors[0] }}>{car1.brand}</div>
                <div style={{ textAlign: 'center', fontSize: 10, color: '#3a4558' }}>PARAMETR</div>
                <div style={{ textAlign: 'left', fontWeight: 800, fontSize: 11, color: colors[1] }}>{car2.brand}</div>
              </div>
              {SPEC_KEYS.map((s, i) => {
                const v1 = s.k ? car1.specs[s.k] : fmt(car1.pricing.asConfigured || car1.pricing.basePrice);
                const v2 = s.k ? car2.specs[s.k] : fmt(car2.pricing.asConfigured || car2.pricing.basePrice);
                return (
                  <div key={i} style={{
                    display: 'grid', gridTemplateColumns: '1fr 2fr 1fr', padding: '8px 14px',
                    borderBottom: '1px solid rgba(255,255,255,0.04)', fontSize: 13, alignItems: 'center',
                  }}>
                    <div style={{ textAlign: 'right', color: '#b0b8c8' }}>{v1}</div>
                    <div style={{ textAlign: 'center', color: '#6878a0', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>{s.l}</div>
                    <div style={{ textAlign: 'left', color: '#b0b8c8' }}>{v2}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Equipment */}
        {tab === 'equip' && (
          <div style={{ animation: 'fadeUp 0.3s ease' }}>
            {cars.map((car, idx) => (
              <div key={car.slug} style={{
                marginTop: 14, padding: '12px 14px', borderRadius: 12,
                background: `rgba(${idx === 0 ? '120,200,80' : '77,138,255'},0.06)`,
                border: `1px solid ${colors[idx]}20`,
              }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: colors[idx], marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                  Wyróżniki — {car.brand} {car.model}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap' }}>
                  {car.equipment.highlights.map(t => (
                    <span key={t} style={{
                      display: 'inline-block', fontSize: 11, padding: '3px 9px', borderRadius: 6,
                      margin: '2px 3px',
                      background: `rgba(${idx === 0 ? '120,200,80' : '77,138,255'},0.12)`,
                      color: idx === 0 ? '#a0d880' : '#7ab0ff',
                      border: `1px solid ${colors[idx]}30`,
                    }}>{t}</span>
                  ))}
                </div>
              </div>
            ))}

            {/* Common equipment */}
            {(() => {
              const set1 = new Set(car1.equipment.standard);
              const common = car2.equipment.standard.filter(e => set1.has(e));
              if (common.length === 0) return null;
              return (
                <div style={{ marginTop: 10, padding: '12px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#6878a0', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.1em' }}>Wspólne</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap' }}>
                    {common.map(t => (
                      <span key={t} style={{
                        display: 'inline-block', fontSize: 11, padding: '3px 9px', borderRadius: 6,
                        margin: '2px 3px', background: 'rgba(255,255,255,0.04)', color: '#8090a8',
                        border: '1px solid rgba(255,255,255,0.06)',
                      }}>{t}</span>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Leasing */}
        {tab === 'leasing' && (
          <div style={{ animation: 'fadeUp 0.3s ease', marginTop: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {cars.map((car, idx) => (
              <LeasingCalc
                key={car.slug}
                brand={car.brand}
                model={car.model}
                version={car.version}
                grossPrice={car.pricing.asConfigured || car.pricing.basePrice}
                color={colors[idx]}
              />
            ))}
          </div>
        )}

        {/* Decide */}
        {tab === 'decide' && (
          <div style={{ animation: 'fadeUp 0.3s ease' }}>
            <div style={{ textAlign: 'center', padding: '14px 0 4px', fontSize: 13, color: '#6878a0' }}>Ustaw priorytety</div>
            <div style={{
              background: 'rgba(255,255,255,0.02)', borderRadius: 14,
              border: '1px solid rgba(255,255,255,0.05)', padding: '12px 16px', marginTop: 8,
            }}>
              {CRITERIA.map(c => (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 0' }}>
                  <span style={{ fontSize: 17, width: 24, textAlign: 'center' }}>{c.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2, fontSize: 12, color: '#c0c8d8' }}>
                      <span>{c.label}</span>
                      <span style={{ color: '#505868', fontSize: 11 }}>
                        {weights[c.id] <= 2 ? 'mało' : weights[c.id] <= 5 ? 'ważne' : weights[c.id] <= 8 ? 'bardzo' : 'kluczowe'}
                      </span>
                    </div>
                    <input type="range" min={1} max={10} value={weights[c.id]}
                      onChange={e => setWeights(w => ({ ...w, [c.id]: +e.target.value }))}
                      style={{
                        width: '100%', height: 5, appearance: 'none',
                        background: `linear-gradient(to right, #4d8aff ${(weights[c.id] - 1) / 9 * 100}%, #2a3040 ${(weights[c.id] - 1) / 9 * 100}%)`,
                        borderRadius: 3, outline: 'none', cursor: 'pointer',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Scores */}
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[0, 1].map(idx => {
                const r = idx === 0 ? s1 : s2;
                const car = cars[idx];
                const isW = winner === idx;
                return (
                  <div key={car.slug} style={{
                    padding: '12px 16px',
                    background: isW ? `linear-gradient(135deg, ${colors[idx]}22, ${colors[idx]}14)` : 'rgba(255,255,255,0.02)',
                    borderRadius: 12,
                    border: isW ? `2px solid ${colors[idx]}66` : '2px solid transparent',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 5 }}>
                      <div>
                        <span style={{ fontWeight: 800, color: colors[idx], fontSize: 14 }}>{car.brand}</span>
                        <span style={{ color: '#c0c8d8', fontSize: 13, marginLeft: 4 }}>{car.model}</span>
                      </div>
                      <div style={{ fontSize: 19, fontWeight: 800, color: isW ? colors[idx] : '#505868' }}>
                        {r.t.toFixed(1)}<span style={{ fontSize: 11, fontWeight: 400, color: '#505868' }}> pkt</span>
                      </div>
                    </div>
                    <div style={{ height: 6, borderRadius: 3, background: '#1a2030', overflow: 'hidden' }}>
                      <div style={{
                        width: `${r.t / r.m * 100}%`, height: '100%', borderRadius: 3,
                        background: isW ? `linear-gradient(90deg, ${colors[idx]}, ${colors[idx]}aa)` : `${colors[idx]}55`,
                        transition: 'width 0.5s ease',
                      }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Winner */}
            <div style={{
              marginTop: 14, padding: '18px', borderRadius: 14, textAlign: 'center',
              background: winner === -1 ? 'rgba(255,255,255,0.03)' : `linear-gradient(135deg, ${colors[winner === -1 ? 0 : winner]}15, ${colors[winner === -1 ? 0 : winner]}10)`,
              border: `1px solid ${winner === -1 ? 'rgba(255,255,255,0.1)' : colors[winner] + '30'}`,
            }}>
              {winner === -1 ? (
                <>
                  <div style={{ fontSize: 26 }}>⚖️</div>
                  <div style={{ fontWeight: 800, fontSize: 16 }}>Remis!</div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 26 }}>🏆</div>
                  <div style={{ fontWeight: 800, fontSize: 16, color: colors[winner] }}>
                    {cars[winner].brand} {cars[winner].model}
                  </div>
                  <div style={{ fontSize: 12, color: '#6878a0', marginTop: 3 }}>
                    +{Math.abs(s1.t - s2.t).toFixed(1)} pkt przewagi
                  </div>
                </>
              )}
            </div>

            {/* Per-criterion breakdown */}
            <div style={{
              marginTop: 14, background: 'rgba(255,255,255,0.02)', borderRadius: 12,
              border: '1px solid rgba(255,255,255,0.05)', padding: '12px 14px',
            }}>
              {CRITERIA.map(c => {
                const ks = (scores.car1 as Record<string, number>)[c.id] * weights[c.id];
                const ts = (scores.car2 as Record<string, number>)[c.id] * weights[c.id];
                const cw = ks > ts ? 0 : ks < ts ? 1 : -1;
                return (
                  <div key={c.id} style={{
                    display: 'grid', gridTemplateColumns: '50px 1fr 50px', alignItems: 'center',
                    padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,0.03)', fontSize: 12,
                  }}>
                    <div style={{ textAlign: 'right', fontWeight: cw === 0 ? 700 : 400, color: cw === 0 ? colors[0] : '#505868' }}>{ks.toFixed(1)}</div>
                    <div style={{ textAlign: 'center', color: '#6878a0', fontSize: 11 }}>{c.icon} {c.label}</div>
                    <div style={{ textAlign: 'left', fontWeight: cw === 1 ? 700 : 400, color: cw === 1 ? colors[1] : '#505868' }}>{ts.toFixed(1)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Share */}
        <div style={{ marginTop: 24, textAlign: 'center' }}>
          <button
            onClick={() => navigator.clipboard.writeText(window.location.href)}
            style={{
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 10, color: '#6878a0', fontSize: 12, padding: '8px 20px',
              cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            Skopiuj link do porównania
          </button>
        </div>
      </div>
    </div>
  );
}
