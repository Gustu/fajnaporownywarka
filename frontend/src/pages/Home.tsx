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

const fuelColors: Record<string, string> = {
  benzyna: '#f0a030',
  diesel: '#6090c0',
  hybryda: '#50b878',
  PHEV: '#40a868',
  elektryczny: '#70b0ff',
};

function FuelBadge({ fuel }: { fuel: string }) {
  return (
    <span style={{
      fontSize: 9,
      fontWeight: 700,
      color: fuelColors[fuel] || '#607090',
      background: `${fuelColors[fuel] || '#607090'}18`,
      padding: '2px 6px',
      borderRadius: 5,
      textTransform: 'uppercase',
      letterSpacing: '0.04em',
    }}>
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

  // Close dropdown on outside click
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
      // Only one generation — send directly
      doSend(`${model.make} ${model.model}`);
    } else {
      // Multiple generations — expand to pick
      const key = `${model.make}|${model.model}`;
      setExpandedModel(expandedModel === key ? null : key);
      setExpandedGen(null);
    }
  };

  const handleGenClick = (model: ModelResult, gen: GenerationOption) => {
    const genKey = `${model.make}|${model.model}|${gen.generation}`;
    if (gen.engines.length <= 3) {
      // Few engines — send the model+gen directly
      doSend(`${model.make} ${model.model} ${gen.years}`);
    } else {
      // Many engines — let user pick or send all
      setExpandedGen(expandedGen === genKey ? null : genKey);
    }
  };

  const handleEngineClick = (model: ModelResult, engine: { name: string; fuel: string }) => {
    doSend(`${model.make} ${model.model} ${engine.name}`);
  };

  const needsConfirm = messages.some(m => m.event?.type === 'confirm') && sessionData && !isLoading;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{
        padding: '40px 16px 24px', textAlign: 'center',
        background: 'linear-gradient(135deg, #0d1117, #141d2b, #0d1117)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}>
        <div style={{
          fontFamily: "'Space Mono', monospace", fontSize: 11, color: '#e05050',
          letterSpacing: '0.2em', textTransform: 'uppercase', marginBottom: 8,
        }}>AI-powered car research</div>
        <h1 style={{
          fontSize: 28, fontWeight: 800,
          background: 'linear-gradient(135deg, #4d8aff, #78c850)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: 6,
        }}>fajnaporownywarka.pl</h1>
        <p style={{ fontSize: 14, color: '#6878a0', maxWidth: 400, margin: '0 auto' }}>
          Wpisz auto lub porównanie — AI zbada dane i wygeneruje raport
        </p>
      </div>

      {/* Main content */}
      <div style={{ flex: 1, maxWidth: 640, margin: '0 auto', width: '100%', padding: '0 14px' }}>

        {/* Search with autocomplete */}
        <form onSubmit={handleSubmit} style={{ marginTop: 24, marginBottom: 20, position: 'relative' }} ref={dropdownRef}>
          <div style={{
            display: 'flex', gap: 8,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: showSuggestions ? '14px 14px 0 0' : 14,
            padding: 6,
          }}>
            <input
              type="text" value={input}
              onChange={e => handleInputChange(e.target.value)}
              onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
              placeholder='np. "Škoda Kodiaq" lub "porównaj kodiaq z tayronem"'
              disabled={isLoading} autoComplete="off"
              style={{
                flex: 1, background: 'transparent', border: 'none', outline: 'none',
                color: '#e0e6f0', fontSize: 15, padding: '10px 12px', fontFamily: 'inherit',
              }}
            />
            <button type="submit" disabled={isLoading || !input.trim()} style={{
              background: isLoading ? '#2a3040' : 'linear-gradient(135deg, #4d8aff, #3a6fd8)',
              border: 'none', borderRadius: 10, color: '#fff', fontWeight: 700, fontSize: 14,
              padding: '10px 20px', cursor: isLoading ? 'not-allowed' : 'pointer',
              fontFamily: 'inherit', opacity: (!input.trim() || isLoading) ? 0.5 : 1,
            }}>
              {isLoading ? '...' : 'Szukaj'}
            </button>
          </div>

          {/* Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div style={{
              position: 'absolute', top: '100%', left: 0, right: 0,
              background: '#161c28', border: '1px solid rgba(255,255,255,0.1)',
              borderTop: 'none', borderRadius: '0 0 14px 14px',
              maxHeight: 420, overflowY: 'auto', zIndex: 50,
            }}>
              {suggestions.map(model => {
                const modelKey = `${model.make}|${model.model}`;
                const isExpanded = expandedModel === modelKey;

                return (
                  <div key={modelKey}>
                    {/* Model row */}
                    <button
                      type="button"
                      onClick={() => handleModelClick(model)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                        padding: '11px 16px',
                        background: isExpanded ? 'rgba(77,138,255,0.06)' : 'transparent',
                        border: 'none', borderBottom: '1px solid rgba(255,255,255,0.04)',
                        cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: 'inherit',
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 15, fontWeight: 600, color: '#e0e6f0' }}>
                          {model.make} {model.model}
                        </div>
                        <div style={{ fontSize: 11, color: '#506080', marginTop: 1 }}>
                          {model.generations.length === 1
                            ? `${model.generations[0].years} · ${model.generations[0].engines.length} silników`
                            : `${model.generations.length} generacje`
                          }
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 4, flexShrink: 0, alignItems: 'center' }}>
                        {[...new Set(model.generations.flatMap(g => g.fuels))].map(f => (
                          <FuelBadge key={f} fuel={f} />
                        ))}
                        {model.generations.length > 1 && (
                          <span style={{ color: '#405070', fontSize: 12, marginLeft: 4 }}>
                            {isExpanded ? '▲' : '▼'}
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Expanded: generations */}
                    {isExpanded && model.generations.map(gen => {
                      const genKey = `${modelKey}|${gen.generation}`;
                      const isGenExpanded = expandedGen === genKey;

                      return (
                        <div key={genKey}>
                          <button
                            type="button"
                            onClick={() => handleGenClick(model, gen)}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                              padding: '9px 16px 9px 32px',
                              background: isGenExpanded ? 'rgba(77,138,255,0.08)' : 'rgba(255,255,255,0.02)',
                              border: 'none', borderBottom: '1px solid rgba(255,255,255,0.03)',
                              cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: 'inherit',
                            }}
                          >
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: 13, fontWeight: 500, color: '#c0c8d8' }}>
                                {gen.years}
                              </div>
                              <div style={{ fontSize: 10, color: '#405060' }}>
                                {gen.engines.length} silników
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: 3 }}>
                              {gen.fuels.map(f => <FuelBadge key={f} fuel={f} />)}
                              {gen.engines.length > 3 && (
                                <span style={{ color: '#405070', fontSize: 11, marginLeft: 4 }}>
                                  {isGenExpanded ? '▲' : '▼'}
                                </span>
                              )}
                            </div>
                          </button>

                          {/* Expanded: individual engines */}
                          {isGenExpanded && (
                            <>
                              <button
                                type="button"
                                onClick={() => doSend(`${model.make} ${model.model} ${gen.years}`)}
                                style={{
                                  width: '100%', padding: '8px 16px 8px 48px',
                                  background: 'rgba(120,200,80,0.06)',
                                  border: 'none', borderBottom: '1px solid rgba(255,255,255,0.03)',
                                  cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left',
                                  color: '#78c850', fontSize: 12, fontWeight: 600,
                                }}
                              >
                                Zbadaj wszystkie wersje →
                              </button>
                              {gen.engines.map(eng => (
                                <button
                                  key={`${eng.name}-${eng.fuel}`}
                                  type="button"
                                  onClick={() => handleEngineClick(model, eng)}
                                  style={{
                                    display: 'flex', alignItems: 'center', gap: 8, width: '100%',
                                    padding: '7px 16px 7px 48px',
                                    background: 'transparent',
                                    border: 'none', borderBottom: '1px solid rgba(255,255,255,0.02)',
                                    cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: 'inherit',
                                  }}
                                >
                                  <span style={{ fontSize: 12, color: '#8898b0', flex: 1 }}>{eng.name}</span>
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
          <div style={{
            background: 'rgba(255,255,255,0.02)', borderRadius: 14,
            border: '1px solid rgba(255,255,255,0.06)', padding: '12px 16px',
            marginBottom: 20, maxHeight: 400, overflowY: 'auto',
          }}>
            {messages.map(msg => (
              <div key={msg.id} style={{
                padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.04)',
              }}>
                {msg.type === 'user' ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{
                      fontSize: 10, color: '#4d8aff', fontWeight: 700,
                      background: 'rgba(77,138,255,0.1)', padding: '2px 6px', borderRadius: 4, flexShrink: 0,
                    }}>TY</span>
                    <span style={{ fontSize: 14, color: '#e0e6f0' }}>{msg.content}</span>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{
                      fontSize: 10, color: '#78c850', fontWeight: 700,
                      background: 'rgba(120,200,80,0.1)', padding: '2px 6px', borderRadius: 4, flexShrink: 0,
                    }}>AI</span>
                    <div>
                      <span style={{ fontSize: 13, color: '#b0b8c8' }}>{msg.content}</span>
                      {msg.event?.type === 'progress' && (
                        <div style={{ marginTop: 4, height: 3, borderRadius: 2, background: '#1a2030', overflow: 'hidden' }}>
                          <div style={{
                            width: `${((msg.event.step || 0) / (msg.event.total || 4)) * 100}%`,
                            height: '100%', background: 'linear-gradient(90deg, #4d8aff, #78c850)', transition: 'width 0.5s ease',
                          }} />
                        </div>
                      )}
                      {msg.event?.type === 'clarify' && msg.event.options && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                          {msg.event.options.map((opt: string) => (
                            <button key={opt} onClick={() => send(opt)} disabled={isLoading} style={{
                              background: 'rgba(77,138,255,0.12)', border: '1px solid rgba(77,138,255,0.25)',
                              borderRadius: 8, color: '#7ab0ff', fontSize: 12, padding: '6px 12px',
                              cursor: 'pointer', fontFamily: 'inherit',
                            }}>{opt}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div style={{ padding: '8px 0', display: 'flex', gap: 4, alignItems: 'center' }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#4d8aff', animation: 'pulse 1s infinite' }} />
                <span style={{ fontSize: 12, color: '#505868' }}>Przetwarzam...</span>
              </div>
            )}

            {needsConfirm && (
              <div style={{ padding: '12px 0', display: 'flex', gap: 8 }}>
                <button onClick={confirm} style={{
                  background: 'linear-gradient(135deg, #78c850, #4a9c2d)', border: 'none', borderRadius: 10,
                  color: '#fff', fontWeight: 700, fontSize: 14, padding: '10px 24px', cursor: 'pointer', fontFamily: 'inherit',
                }}>Tak, szukaj!</button>
                <button onClick={() => setInput('')} style={{
                  background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 10, color: '#8090a8', fontSize: 13, padding: '10px 16px', cursor: 'pointer', fontFamily: 'inherit',
                }}>Anuluj</button>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        )}

        {/* Cached cars */}
        {cachedCars.length > 0 && messages.length === 0 && (
          <div>
            <div style={{
              fontFamily: "'Space Mono', monospace", fontSize: 10, textTransform: 'uppercase',
              letterSpacing: '0.15em', color: '#3a4558', fontWeight: 700, marginBottom: 10,
            }}>Dostępne raporty</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {cachedCars.map(car => (
                <button key={car.slug} onClick={() => navigate(`/raport/${car.slug}`)} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '12px 16px', background: 'rgba(255,255,255,0.02)',
                  border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12,
                  cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', color: 'inherit',
                }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#e0e6f0' }}>{car.brand} {car.model}</div>
                    <div style={{ fontSize: 12, color: '#6878a0' }}>{car.version} {car.engine}</div>
                  </div>
                  <span style={{ color: '#3a4558', fontSize: 18 }}>→</span>
                </button>
              ))}
            </div>
            {cachedCars.length >= 2 && (
              <button onClick={() => navigate(`/porownaj/${cachedCars[0].slug}/${cachedCars[1].slug}`)} style={{
                marginTop: 12, width: '100%', padding: '14px',
                background: 'linear-gradient(135deg, rgba(77,138,255,0.08), rgba(120,200,80,0.08))',
                border: '1px solid rgba(77,138,255,0.15)', borderRadius: 12, cursor: 'pointer',
                fontFamily: 'inherit', color: '#4d8aff', fontWeight: 700, fontSize: 14, textAlign: 'center',
              }}>
                Porównaj {cachedCars[0].brand} {cachedCars[0].model} vs {cachedCars[1].brand} {cachedCars[1].model}
              </button>
            )}
          </div>
        )}

        {messages.length === 0 && cachedCars.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#3a4558' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🚗</div>
            <div style={{ fontSize: 13 }}>Wpisz nazwę samochodu aby rozpocząć</div>
          </div>
        )}
      </div>

      <div style={{
        textAlign: 'center', padding: '20px 0', fontSize: 10,
        color: '#1a2030', fontFamily: "'Space Mono', monospace",
      }}>fajnaporownywarka.pl — AI-powered car research</div>
    </div>
  );
}
