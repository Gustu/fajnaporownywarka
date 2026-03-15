import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { fetchReport, fetchCachedCars } from '../api/client';
import type { CarReport } from '../types/car';
import LeasingCalc from '../components/LeasingCalc';

const fmt = (n: number) => Math.round(n).toLocaleString('pl-PL') + ' zł';

export default function Report() {
  const { slug } = useParams<{ slug: string }>();
  const [car, setCar] = useState<CarReport | null>(null);
  const [otherCars, setOtherCars] = useState<Array<{ slug: string; label: string }>>([]);
  const [tab, setTab] = useState<'overview' | 'specs' | 'equip' | 'leasing'>('overview');
  const navigate = useNavigate();

  useEffect(() => {
    if (!slug) return;
    fetchReport(slug).then(setCar);
    fetchCachedCars().then((cars: Array<{ slug: string; label: string }>) => {
      setOtherCars(cars.filter((c: { slug: string }) => c.slug !== slug));
    });
  }, [slug]);

  if (!car) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ animation: 'pulse 1s infinite', color: '#4d8aff' }}>Ładowanie raportu...</div>
      </div>
    );
  }

  const tabs = [
    { id: 'overview' as const, l: 'Przegląd' },
    { id: 'specs' as const, l: 'Dane' },
    { id: 'equip' as const, l: 'Wyposażenie' },
    { id: 'leasing' as const, l: 'Leasing' },
  ];

  const specRows = [
    { l: 'Moc', v: car.specs.power },
    { l: 'Moment obr.', v: car.specs.torque },
    { l: '0-100 km/h', v: car.specs.accel },
    { l: 'V-max', v: car.specs.vmax },
    { l: 'Spalanie', v: car.specs.fuel },
    { l: 'CO₂', v: car.specs.co2 },
    { l: 'Bagażnik', v: car.specs.trunk },
    { l: 'Bagażnik max', v: car.specs.trunkMax },
    { l: 'Długość', v: car.specs.length },
    { l: 'Szerokość', v: car.specs.width },
    { l: 'Wysokość', v: car.specs.height },
    { l: 'Rozstaw osi', v: car.specs.wheelbase },
    { l: 'Masa', v: car.specs.weight },
    { l: 'Zbiornik', v: car.specs.tank },
    { l: 'Śr. zawracania', v: car.specs.turning },
    { l: 'Napęd', v: car.specs.drive },
    { l: 'Skrzynia', v: car.specs.gearbox },
    { l: 'Felgi', v: car.specs.wheels },
    { l: 'Miejsca', v: car.specs.seats },
    { l: 'Gwarancja', v: car.specs.warranty },
    { l: 'Limit gwar.', v: car.specs.warLimit },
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 22, color: '#e0e6f0' }}>
                {car.brand} {car.model}
              </div>
              <div style={{ fontSize: 14, color: '#6878a0' }}>
                {car.version} · {car.engine}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10, color: '#505868' }}>od</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#78c850' }}>
                {fmt(car.pricing.asConfigured || car.pricing.basePrice)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex', justifyContent: 'center', gap: 2, padding: '10px 6px',
        position: 'sticky', top: 0, background: '#0d1117', zIndex: 10,
        borderBottom: '1px solid rgba(255,255,255,0.04)',
      }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            padding: '7px 13px', borderRadius: 7, border: 'none',
            background: tab === t.id ? 'rgba(77,138,255,0.14)' : 'transparent',
            color: tab === t.id ? '#4d8aff' : '#6878a0',
            fontWeight: tab === t.id ? 700 : 500, fontSize: 13,
            cursor: 'pointer', fontFamily: 'inherit',
          }}>{t.l}</button>
        ))}
      </div>

      <div style={{ maxWidth: 640, margin: '0 auto', padding: '0 14px' }}>
        {/* Overview */}
        {tab === 'overview' && (
          <div style={{ animation: 'fadeUp 0.3s ease' }}>
            {/* Price card */}
            <div style={{
              marginTop: 16, padding: '16px',
              background: 'rgba(120,200,80,0.06)',
              border: '1px solid rgba(120,200,80,0.15)',
              borderRadius: 14,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: 12, color: '#6878a0' }}>Cena katalogowa</span>
                <span style={{ fontSize: 14, color: '#8090a8' }}>{fmt(car.pricing.basePrice)}</span>
              </div>
              {car.pricing.asConfigured && car.pricing.asConfigured !== car.pricing.basePrice && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 12, color: '#78c850', fontWeight: 600 }}>Z konfiguracją</span>
                  <span style={{ fontSize: 18, fontWeight: 800 }}>{fmt(car.pricing.asConfigured)}</span>
                </div>
              )}
            </div>

            {/* Best for */}
            <div style={{
              marginTop: 12, padding: '14px 16px', borderRadius: 12,
              background: 'rgba(77,138,255,0.06)', border: '1px solid rgba(77,138,255,0.12)',
            }}>
              <div style={{ fontSize: 10, color: '#4d8aff', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>
                Dla kogo
              </div>
              <div style={{ fontSize: 13, color: '#b0b8c8', lineHeight: 1.5 }}>{car.analysis.bestFor}</div>
            </div>

            {/* Pros / Cons */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
              {[
                { items: car.analysis.pros, tc: '#78c850', lbl: 'Zalety', s: '✓' },
                { items: car.analysis.cons, tc: '#e05050', lbl: 'Wady', s: '✗' },
              ].map(({ items, tc, lbl, s }) => (
                <div key={lbl} style={{
                  padding: '12px 14px', borderRadius: 12,
                  background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)',
                }}>
                  <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.1em', color: tc, fontWeight: 700, marginBottom: 8 }}>{lbl}</div>
                  {items.map((p, i) => (
                    <div key={i} style={{ fontSize: 12, color: '#b0b8c8', padding: '2px 0', lineHeight: 1.4, display: 'flex', gap: 4 }}>
                      <span style={{ color: tc, flexShrink: 0 }}>{s}</span>{p}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* Competitors */}
            <div style={{ marginTop: 12, padding: '12px 14px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: '#6878a0', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>Konkurenci</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {car.analysis.competitors.map(c => (
                  <span key={c} style={{
                    fontSize: 11, padding: '3px 9px', borderRadius: 6,
                    background: 'rgba(255,255,255,0.04)', color: '#8090a8',
                    border: '1px solid rgba(255,255,255,0.06)',
                  }}>{c}</span>
                ))}
              </div>
            </div>

            {/* Sources */}
            {car.sources.length > 0 && (
              <div style={{ marginTop: 10, fontSize: 10, color: '#3a4558' }}>
                Źródła: {car.sources.join(' · ')}
              </div>
            )}
          </div>
        )}

        {/* Specs */}
        {tab === 'specs' && (
          <div style={{ animation: 'fadeUp 0.3s ease' }}>
            <div style={{
              marginTop: 16, background: 'rgba(255,255,255,0.02)',
              borderRadius: 14, border: '1px solid rgba(255,255,255,0.05)', overflow: 'hidden',
            }}>
              {specRows.map((row, i) => (
                <div key={i} style={{
                  display: 'flex', justifyContent: 'space-between', padding: '10px 16px',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                  fontSize: 13,
                }}>
                  <span style={{ color: '#6878a0', fontWeight: 600 }}>{row.l}</span>
                  <span style={{ color: '#e0e6f0', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{row.v}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Equipment */}
        {tab === 'equip' && (
          <div style={{ animation: 'fadeUp 0.3s ease' }}>
            {[
              { items: car.equipment.highlights, title: 'Wyróżniki', bg: 'rgba(77,138,255,0.06)', bc: 'rgba(77,138,255,0.12)', tc: '#4d8aff' },
              { items: car.equipment.standard, title: 'Wyposażenie standardowe', bg: 'rgba(255,255,255,0.02)', bc: 'rgba(255,255,255,0.05)', tc: '#6878a0' },
              { items: car.equipment.optional, title: 'Opcje', bg: 'rgba(255,255,255,0.02)', bc: 'rgba(255,255,255,0.05)', tc: '#505868' },
            ].map(({ items, title, bg, bc, tc }) => (
              <div key={title} style={{ marginTop: 14, padding: '12px 14px', borderRadius: 12, background: bg, border: `1px solid ${bc}` }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: tc, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{title}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap' }}>
                  {items.map(t => (
                    <span key={t} style={{
                      display: 'inline-block', fontSize: 11, padding: '3px 9px', borderRadius: 6,
                      margin: '2px 3px', background: 'rgba(255,255,255,0.04)', color: '#8090a8',
                      border: '1px solid rgba(255,255,255,0.06)',
                    }}>{t}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Leasing */}
        {tab === 'leasing' && (
          <div style={{ animation: 'fadeUp 0.3s ease', marginTop: 16 }}>
            <LeasingCalc
              brand={car.brand}
              model={car.model}
              version={car.version}
              grossPrice={car.pricing.asConfigured || car.pricing.basePrice}
            />
          </div>
        )}

        {/* Compare CTA */}
        {otherCars.length > 0 && (
          <div style={{ marginTop: 24 }}>
            <div style={{
              fontFamily: "'Space Mono', monospace",
              fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.15em',
              color: '#3a4558', fontWeight: 700, marginBottom: 10,
            }}>
              Porównaj z innym autem
            </div>
            {otherCars.map(other => (
              <button
                key={other.slug}
                onClick={() => navigate(`/porownaj/${slug}/${other.slug}`)}
                style={{
                  display: 'block', width: '100%', padding: '12px 16px', marginBottom: 6,
                  background: 'linear-gradient(135deg, rgba(77,138,255,0.06), rgba(120,200,80,0.06))',
                  border: '1px solid rgba(77,138,255,0.12)',
                  borderRadius: 12, cursor: 'pointer', fontFamily: 'inherit',
                  color: '#4d8aff', fontWeight: 600, fontSize: 13, textAlign: 'center',
                }}
              >
                vs {other.label}
              </button>
            ))}
          </div>
        )}

        {/* Share */}
        <div style={{ marginTop: 20, textAlign: 'center' }}>
          <button
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
            }}
            style={{
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 10, color: '#6878a0', fontSize: 12, padding: '8px 20px',
              cursor: 'pointer', fontFamily: 'inherit',
            }}
          >
            Skopiuj link do raportu
          </button>
        </div>
      </div>
    </div>
  );
}
