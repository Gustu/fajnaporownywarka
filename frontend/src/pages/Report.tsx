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
      <div className="min-h-screen flex items-center justify-center bg-sand-50">
        <div className="animate-pulse-custom text-teal-700 font-body">Ładowanie raportu...</div>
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
          <div className="flex justify-between items-end">
            <div>
              <div className="font-display text-[26px] text-sand-700">
                {car.brand} <span className="italic">{car.model}</span>
              </div>
              <div className="text-sm text-sand-500 mt-0.5">{car.version} · {car.engine}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] text-sand-400 font-mono uppercase">od</div>
              <div className="text-[22px] font-extrabold text-teal-700">
                {fmt(car.pricing.asConfigured || car.pricing.basePrice)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex justify-center gap-0.5 px-1.5 py-2.5 sticky top-0 bg-sand-50 z-10 border-b border-sand-200">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg border-none text-[13px] cursor-pointer font-body transition-all ${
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
            {/* Price card */}
            <div className="mt-4 p-4 bg-white border border-sand-300 rounded-2xl shadow-sm">
              <div className="flex justify-between mb-2.5">
                <span className="text-[13px] text-sand-500">Cena katalogowa</span>
                <span className="text-sm text-sand-600">{fmt(car.pricing.basePrice)}</span>
              </div>
              {car.pricing.asConfigured && car.pricing.asConfigured !== car.pricing.basePrice && (
                <div className="flex justify-between items-baseline border-t border-sand-200 pt-2.5">
                  <span className="text-[13px] text-teal-700 font-bold">Z konfiguracją</span>
                  <span className="text-xl font-extrabold text-sand-700">{fmt(car.pricing.asConfigured)}</span>
                </div>
              )}
            </div>

            {/* Best for */}
            <div className="mt-3 px-4 py-3.5 rounded-xl bg-teal-100 border border-teal-700/20">
              <div className="text-[10px] text-teal-700 font-extrabold uppercase tracking-widest mb-1 font-mono">Dla kogo</div>
              <div className="text-sm text-sand-600 leading-relaxed">{car.analysis.bestFor}</div>
            </div>

            {/* Pros / Cons */}
            <div className="grid grid-cols-2 gap-2.5 mt-3">
              {[
                { items: car.analysis.pros, color: 'forest', lbl: 'Zalety', s: '✓' },
                { items: car.analysis.cons, color: 'rose', lbl: 'Wady', s: '✗' },
              ].map(({ items, color, lbl, s }) => (
                <div key={lbl} className={`p-3.5 rounded-xl bg-${color}-100 border border-sand-200`}>
                  <div className={`text-[10px] uppercase tracking-widest text-${color}-600 font-extrabold mb-2 font-mono`}>{lbl}</div>
                  {items.map((p, i) => (
                    <div key={i} className="text-xs text-sand-600 py-0.5 leading-snug flex gap-1">
                      <span className={`text-${color}-600 shrink-0 font-bold`}>{s}</span>{p}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* Competitors */}
            <div className="mt-3 p-3.5 rounded-xl bg-white border border-sand-300">
              <div className="text-[10px] font-extrabold text-sand-400 uppercase tracking-widest mb-2 font-mono">Konkurenci</div>
              <div className="flex flex-wrap gap-1.5">
                {car.analysis.competitors.map(c => (
                  <span key={c} className="text-xs px-2.5 py-1 rounded-md bg-sand-100 text-sand-600 border border-sand-300 font-medium">
                    {c}
                  </span>
                ))}
              </div>
            </div>

            {car.sources.length > 0 && (
              <div className="mt-3 text-[11px] text-sand-400 leading-relaxed">
                Źródła: {car.sources.join(' · ')}
              </div>
            )}
          </div>
        )}

        {/* Specs */}
        {tab === 'specs' && (
          <div className="animate-fadeUp">
            <div className="mt-4 bg-white rounded-2xl border border-sand-300 overflow-hidden shadow-sm">
              {specRows.map((row, i) => (
                <div key={i} className={`flex justify-between px-4 py-3 text-[13px] border-b border-sand-200 last:border-none ${i % 2 === 1 ? 'bg-sand-100' : ''}`}>
                  <span className="text-sand-500 font-semibold">{row.l}</span>
                  <span className="text-sand-700 font-medium tabular-nums">{row.v}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Equipment */}
        {tab === 'equip' && (
          <div className="animate-fadeUp">
            {[
              { items: car.equipment.highlights, title: 'Wyróżniki', containerClass: 'bg-teal-100 border-teal-700/20', titleClass: 'text-teal-700', chipClass: 'bg-teal-50 text-teal-700 border-teal-700/15' },
              { items: car.equipment.standard, title: 'Wyposażenie standardowe', containerClass: 'bg-white border-sand-300', titleClass: 'text-sand-500', chipClass: 'bg-sand-100 text-sand-600 border-sand-200' },
              { items: car.equipment.optional, title: 'Opcje', containerClass: 'bg-white border-sand-300', titleClass: 'text-sand-400', chipClass: 'bg-sand-200 text-sand-500 border-sand-300' },
            ].map(({ items, title, containerClass, titleClass, chipClass }) => (
              <div key={title} className={`mt-3.5 p-3.5 rounded-xl border ${containerClass}`}>
                <div className={`text-[10px] font-extrabold uppercase tracking-widest mb-2 font-mono ${titleClass}`}>{title}</div>
                <div className="flex flex-wrap gap-1">
                  {items.map(t => (
                    <span key={t} className={`text-xs px-2.5 py-1 rounded-md border font-medium ${chipClass}`}>{t}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Leasing */}
        {tab === 'leasing' && (
          <div className="animate-fadeUp mt-4">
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
          <div className="mt-7">
            <div className="text-[10px] uppercase tracking-widest text-sand-400 font-bold mb-2.5 font-mono">
              Porównaj z innym autem
            </div>
            {otherCars.map(other => (
              <button
                key={other.slug}
                onClick={() => navigate(`/porownaj/${slug}/${other.slug}`)}
                className="block w-full py-3.5 px-4 mb-1.5 bg-teal-100 border border-teal-700/20 rounded-xl cursor-pointer font-body text-teal-700 font-bold text-sm text-center hover:bg-teal-100/70 transition-colors"
              >
                vs {other.label}
              </button>
            ))}
          </div>
        )}

        {/* Share */}
        <div className="mt-6 text-center">
          <button
            onClick={() => navigator.clipboard.writeText(window.location.href)}
            className="bg-white border border-sand-300 rounded-xl text-sand-500 text-xs px-6 py-2.5 cursor-pointer font-body font-semibold hover:border-teal-700 transition-colors"
          >
            Skopiuj link do raportu
          </button>
        </div>
      </div>
    </div>
  );
}
