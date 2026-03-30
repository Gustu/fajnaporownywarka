import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useChat } from '../hooks/useChat';
import { fetchCachedCars, searchModels, type ModelResult, type GenerationOption } from '../api/client';

interface CachedCar {
  slug: string;
  brand: string;
  model: string;
  version: string;
  engine: string;
  label: string;
}

const fuelStyle: Record<string, string> = {
  benzyna: 'text-amber-600 bg-amber-100',
  diesel: 'text-ocean-600 bg-ocean-100',
  hybryda: 'text-forest-600 bg-forest-100',
  PHEV: 'text-teal-700 bg-teal-100',
  elektryczny: 'text-ocean-600 bg-ocean-100',
};

function FuelBadge({ fuel }: { fuel: string }) {
  return (
    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded tracking-wide uppercase ${fuelStyle[fuel] || 'text-sand-500 bg-sand-200'}`}>
      {fuel}
    </span>
  );
}

export default function Home() {
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState<ModelResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [expandedModel, setExpandedModel] = useState<string | null>(null);
  const [expandedGen, setExpandedGen] = useState<string | null>(null);
  const [cachedCars, setCachedCars] = useState<CachedCar[]>([]);
  const { messages, isLoading, result, sessionData, send, confirm } = useChat();
  const navigate = useNavigate();
  const chatEndRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLFormElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => { fetchCachedCars().then(setCachedCars); }, []);
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);
  useEffect(() => {
    if (!result) return;
    if (result.type === 'report') navigate(`/raport/${result.slug}`);
    else if (result.type === 'comparison') {
      const slugs = result.slug.split('-vs-');
      navigate(`/porownaj/${slugs[0]}/${slugs[1]}`);
    }
  }, [result, navigate]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
        setExpandedModel(null);
        setExpandedGen(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const doSearch = useCallback(async (q: string) => {
    if (q.length < 2) { setSuggestions([]); setShowSuggestions(false); return; }
    const results = await searchModels(q);
    setSuggestions(results);
    setShowSuggestions(results.length > 0);
    setExpandedModel(null);
    setExpandedGen(null);
  }, []);

  const handleInputChange = (val: string) => {
    setInput(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(val), 150);
  };

  const doSend = (query: string) => {
    setShowSuggestions(false);
    setExpandedModel(null);
    setExpandedGen(null);
    setInput('');
    send(query);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    doSend(input.trim());
  };

  const handleModelClick = (model: ModelResult) => {
    if (model.generations.length === 1) {
      doSend(`${model.make} ${model.model}`);
    } else {
      const key = `${model.make}|${model.model}`;
      setExpandedModel(expandedModel === key ? null : key);
      setExpandedGen(null);
    }
  };

  const handleGenClick = (model: ModelResult, gen: GenerationOption) => {
    const genKey = `${model.make}|${model.model}|${gen.generation}`;
    if (gen.engines.length <= 3) {
      doSend(`${model.make} ${model.model} ${gen.years}`);
    } else {
      setExpandedGen(expandedGen === genKey ? null : genKey);
    }
  };

  const handleEngineClick = (model: ModelResult, engine: { name: string; fuel: string }) => {
    doSend(`${model.make} ${model.model} ${engine.name}`);
  };

  const needsConfirm = messages.some(m => m.event?.type === 'confirm') && sessionData && !isLoading;

  return (
    <div className="min-h-screen flex flex-col bg-sand-50">
      {/* Hero */}
      <div className="pt-14 pb-12 px-5 text-center relative overflow-hidden bg-gradient-to-b from-white to-sand-50">
        {/* Decorative blurs */}
        <div className="absolute -top-15 -right-15 w-70 h-70 rounded-full bg-[radial-gradient(circle,var(--color-teal-50)_0%,transparent_70%)] opacity-70 pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-50 h-50 rounded-full bg-[radial-gradient(circle,var(--color-amber-100)_0%,transparent_70%)] opacity-50 pointer-events-none" />

        <div className="relative z-10">
          <div className="animate-fadeUp inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-teal-100 text-teal-700 text-xs font-bold tracking-wide mb-4">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 1L8.5 5L13 5.5L9.5 8.5L10.5 13L7 11L3.5 13L4.5 8.5L1 5.5L5.5 5L7 1Z" fill="currentColor" opacity="0.3"/>
              <path d="M7 1L8.5 5L13 5.5L9.5 8.5L10.5 13L7 11L3.5 13L4.5 8.5L1 5.5L5.5 5L7 1Z" stroke="currentColor" strokeWidth="1"/>
            </svg>
            Raport w 30 sekund
          </div>

          <h1 className="animate-fadeUp delay-1 font-display text-[clamp(32px,6vw,48px)] font-normal text-sand-700 leading-tight mb-3">
            Porównaj samochody<br />
            <span className="italic text-teal-700">z pomocą AI</span>
          </h1>

          <p className="animate-fadeUp delay-2 text-base text-sand-500 max-w-[420px] mx-auto leading-relaxed">
            Wpisz nazwę auta — AI zbada dane techniczne, ceny i wyposażenie, a następnie wygeneruje szczegółowy raport
          </p>
        </div>
      </div>

      {/* Main */}
      <div className="animate-fadeUp delay-3 flex-1 max-w-[600px] mx-auto w-full px-4">

        {/* Search */}
        <form onSubmit={handleSubmit} className="mb-7 relative" ref={dropdownRef}>
          <div className={`flex bg-white border-2 border-sand-300 shadow-lg overflow-hidden transition-all ${showSuggestions ? 'rounded-t-[14px]' : 'rounded-[14px]'}`}>
            <div className="pl-4 flex items-center text-sand-400">
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.8"/>
                <path d="M12 12L16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </div>
            <input
              type="text" value={input}
              onChange={e => handleInputChange(e.target.value)}
              onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
              placeholder='np. "Škoda Kodiaq" lub "porównaj kodiaq z tayronem"'
              disabled={isLoading} autoComplete="off"
              className="flex-1 bg-transparent border-none outline-none text-sand-700 text-[15px] py-3.5 px-3 font-body placeholder:text-sand-400"
            />
            <button type="submit" disabled={isLoading || !input.trim()}
              className="bg-teal-700 text-white font-bold text-sm px-6 py-3.5 cursor-pointer font-body transition-opacity disabled:opacity-40 disabled:cursor-not-allowed hover:bg-teal-600 border-none"
            >
              {isLoading ? '...' : 'Szukaj'}
            </button>
          </div>

          {/* Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="animate-slideDown absolute top-full left-0 right-0 bg-white border-2 border-sand-300 border-t border-t-sand-200 rounded-b-[14px] max-h-[420px] overflow-y-auto z-50 shadow-xl">
              {suggestions.map(model => {
                const modelKey = `${model.make}|${model.model}`;
                const isExpanded = expandedModel === modelKey;

                return (
                  <div key={modelKey}>
                    <button
                      type="button"
                      onClick={() => handleModelClick(model)}
                      className={`flex items-center gap-2.5 w-full px-4 py-3 border-none border-b border-b-sand-200 cursor-pointer font-body text-left transition-colors ${isExpanded ? 'bg-teal-50' : 'hover:bg-sand-100'}`}
                    >
                      <div className="flex-1">
                        <div className="text-[15px] font-bold text-sand-700">
                          {model.make} {model.model}
                        </div>
                        <div className="text-xs text-sand-500 mt-0.5">
                          {model.generations.length === 1
                            ? `${model.generations[0].years} · ${model.generations[0].engines.length} silników`
                            : `${model.generations.length} generacje`
                          }
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0 items-center">
                        {[...new Set(model.generations.flatMap(g => g.fuels))].map(f => (
                          <FuelBadge key={f} fuel={f} />
                        ))}
                        {model.generations.length > 1 && (
                          <span className="text-sand-400 text-xs ml-1">
                            {isExpanded ? '▲' : '▼'}
                          </span>
                        )}
                      </div>
                    </button>

                    {isExpanded && model.generations.map(gen => {
                      const genKey = `${modelKey}|${gen.generation}`;
                      const isGenExpanded = expandedGen === genKey;

                      return (
                        <div key={genKey}>
                          <button
                            type="button"
                            onClick={() => handleGenClick(model, gen)}
                            className={`flex items-center gap-2.5 w-full py-2.5 pr-4 pl-8 border-none border-b border-b-sand-200 cursor-pointer font-body text-left transition-colors ${isGenExpanded ? 'bg-teal-100' : 'bg-sand-100 hover:bg-sand-200'}`}
                          >
                            <div className="flex-1">
                              <div className="text-[13px] font-semibold text-sand-600">{gen.years}</div>
                              <div className="text-[11px] text-sand-500">{gen.engines.length} silników</div>
                            </div>
                            <div className="flex gap-1">
                              {gen.fuels.map(f => <FuelBadge key={f} fuel={f} />)}
                              {gen.engines.length > 3 && (
                                <span className="text-sand-400 text-[11px] ml-1">
                                  {isGenExpanded ? '▲' : '▼'}
                                </span>
                              )}
                            </div>
                          </button>

                          {isGenExpanded && (
                            <>
                              <button
                                type="button"
                                onClick={() => doSend(`${model.make} ${model.model} ${gen.years}`)}
                                className="w-full py-2 pr-4 pl-12 bg-forest-100 border-none border-b border-b-sand-200 cursor-pointer font-body text-left text-forest-600 text-xs font-bold hover:bg-forest-100/80"
                              >
                                Zbadaj wszystkie wersje →
                              </button>
                              {gen.engines.map(eng => (
                                <button
                                  key={`${eng.name}-${eng.fuel}`}
                                  type="button"
                                  onClick={() => handleEngineClick(model, eng)}
                                  className="flex items-center gap-2 w-full py-2 pr-4 pl-12 bg-transparent border-none border-b border-b-sand-200 cursor-pointer font-body text-left hover:bg-sand-100 transition-colors"
                                >
                                  <span className="text-[13px] text-sand-600 flex-1">{eng.name}</span>
                                  <FuelBadge fuel={eng.fuel} />
                                </button>
                              ))}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </form>

        {/* Chat messages */}
        {messages.length > 0 && (
          <div className="bg-white rounded-2xl border border-sand-300 px-4 py-3 mb-6 max-h-[400px] overflow-y-auto shadow-sm">
            {messages.map(msg => (
              <div key={msg.id} className="py-2 border-b border-sand-200 last:border-none">
                {msg.type === 'user' ? (
                  <div className="flex gap-2 items-start">
                    <span className="text-[10px] text-teal-700 font-extrabold bg-teal-100 px-1.5 py-0.5 rounded font-mono shrink-0">TY</span>
                    <span className="text-sm text-sand-700">{msg.content}</span>
                  </div>
                ) : (
                  <div className="flex gap-2 items-start">
                    <span className="text-[10px] text-amber-600 font-extrabold bg-amber-100 px-1.5 py-0.5 rounded font-mono shrink-0">AI</span>
                    <div className="flex-1">
                      <span className="text-[13px] text-sand-600">{msg.content}</span>
                      {msg.event?.type === 'progress' && (
                        <div className="mt-1.5 h-1 rounded-sm bg-sand-200 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-teal-700 to-teal-500 rounded-sm transition-[width] duration-500 ease-out"
                            style={{ width: `${((msg.event.step || 0) / (msg.event.total || 4)) * 100}%` }}
                          />
                        </div>
                      )}
                      {msg.event?.type === 'clarify' && msg.event.options && (
                        <div className="flex gap-1.5 flex-wrap mt-2">
                          {msg.event.options.map((opt: string) => (
                            <button key={opt} onClick={() => send(opt)} disabled={isLoading}
                              className="bg-teal-100 border border-teal-700/20 rounded-lg text-teal-700 text-xs px-3 py-1.5 cursor-pointer font-body font-semibold hover:bg-teal-100/70 transition-colors"
                            >{opt}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="py-2.5 flex gap-1.5 items-center">
                <div className="w-1.5 h-1.5 rounded-full bg-teal-700 animate-pulse-custom" />
                <span className="text-xs text-sand-500">Przetwarzam...</span>
              </div>
            )}

            {needsConfirm && (
              <div className="py-3 flex gap-2">
                <button onClick={confirm}
                  className="bg-teal-700 border-none rounded-xl text-white font-bold text-sm px-6 py-2.5 cursor-pointer font-body hover:bg-teal-600 transition-colors"
                >Tak, szukaj!</button>
                <button onClick={() => setInput('')}
                  className="bg-sand-200 border border-sand-300 rounded-xl text-sand-500 text-[13px] px-4 py-2.5 cursor-pointer font-body hover:bg-sand-300 transition-colors"
                >Anuluj</button>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}

        {/* Feature cards + cached cars — only when no chat */}
        {messages.length === 0 && (
          <>
            <div className="grid grid-cols-3 gap-2.5 mb-7">
              {[
                {
                  icon: <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M10 2L12.5 7.5L18 8.5L14 12.5L15 18L10 15.5L5 18L6 12.5L2 8.5L7.5 7.5L10 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg>,
                  title: 'Analiza AI',
                  desc: 'Szczegółowe raporty generowane przez sztuczną inteligencję',
                },
                {
                  icon: <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><rect x="2" y="4" width="7" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><rect x="11" y="4" width="7" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M5.5 7H6.5M5.5 9.5H6.5M14.5 7H15.5M14.5 9.5H15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>,
                  title: 'Porównania',
                  desc: 'Zestawienie aut obok siebie z oceną punktową',
                },
                {
                  icon: <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.5"/><path d="M10 6V10L13 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>,
                  title: 'Aktualne dane',
                  desc: 'Ceny i konfiguracje z polskiego rynku na 2025/2026',
                },
              ].map((f, i) => (
                <div key={i} className={`animate-fadeUp delay-${4 + i} p-4 bg-white border border-sand-300 rounded-xl text-center`}>
                  <div className="text-teal-700 mb-2 flex justify-center">{f.icon}</div>
                  <div className="text-[13px] font-bold text-sand-700 mb-1">{f.title}</div>
                  <div className="text-[11px] text-sand-500 leading-snug">{f.desc}</div>
                </div>
              ))}
            </div>

            {cachedCars.length > 0 && (
              <div className="animate-fadeUp delay-7">
                <div className="text-[11px] uppercase tracking-widest text-sand-400 font-bold mb-2.5 font-mono">
                  Gotowe raporty
                </div>
                <div className="flex flex-col gap-1.5">
                  {cachedCars.map(car => (
                    <button key={car.slug} onClick={() => navigate(`/raport/${car.slug}`)}
                      className="flex justify-between items-center px-4 py-3.5 bg-white border border-sand-300 rounded-xl cursor-pointer font-body text-left shadow-sm hover:border-teal-700 hover:shadow-md transition-all"
                    >
                      <div>
                        <div className="font-bold text-sm text-sand-700">{car.brand} {car.model}</div>
                        <div className="text-xs text-sand-500">{car.version} {car.engine}</div>
                      </div>
                      <span className="text-teal-700 text-base font-semibold">→</span>
                    </button>
                  ))}
                </div>
                {cachedCars.length >= 2 && (
                  <button onClick={() => navigate(`/porownaj/${cachedCars[0].slug}/${cachedCars[1].slug}`)}
                    className="mt-2.5 w-full py-3.5 bg-teal-100 border border-teal-700/20 rounded-xl cursor-pointer font-body text-teal-700 font-bold text-sm text-center hover:bg-teal-100/70 transition-colors"
                  >
                    Porównaj {cachedCars[0].brand} {cachedCars[0].model} vs {cachedCars[1].brand} {cachedCars[1].model}
                  </button>
                )}
              </div>
            )}

            {cachedCars.length === 0 && (
              <div className="animate-fadeUp delay-7 text-center py-8 text-sand-400">
                <div className="text-4xl mb-2.5 opacity-60">🚗</div>
                <div className="text-[13px] text-sand-500">Wpisz nazwę samochodu aby rozpocząć</div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <footer className="text-center py-7 px-4 text-[11px] text-sand-400 font-mono border-t border-sand-200 mt-auto">
        fajnaporownywarka.pl — dane orientacyjne, zweryfikuj u dealera
      </footer>
    </div>
  );
}
