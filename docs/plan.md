# Implementation Plan: fajnaporownywarka.pl

## Summary

Porównywarka samochodów z AI — user wpisuje prompt, Agent SDK robi research, generuje raport. Raporty są shareowalne i płatne (monetyzacja później). Dealerzy dostają darmowe raporty do udostępniania klientom.

## Architecture

```
┌─────────────────────────────────────────────────┐
│                   FRONTEND                       │
│              Vite + React + TS                   │
│                                                  │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐  │
│  │  Prompt   │  │  Raport  │  │  Porównanie   │  │
│  │  (home)   │  │  (solo)  │  │  (side-by-side)│ │
│  └──────────┘  └──────────┘  └───────────────┘  │
└────────────────────┬────────────────────────────┘
                     │ SSE stream
┌────────────────────┴────────────────────────────┐
│                   BACKEND                        │
│             Express + TypeScript                 │
│                                                  │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐  │
│  │  /api/    │  │  Cache   │  │  Agent SDK    │  │
│  │  chat     │  │  Manager │  │  Researcher   │  │
│  └──────────┘  └──────────┘  └───────────────┘  │
│                      │                           │
│              ┌───────┴───────┐                   │
│              │  cache/cars/  │                   │
│              │  *.json       │                   │
│              └───────────────┘                   │
└──────────────────────────────────────────────────┘
```

## UX Flow

### 1. Landing (prompt-first)
```
┌─────────────────────────────────────────┐
│                                         │
│      🚗 fajnaporownywarka.pl            │
│                                         │
│  ┌───────────────────────────────────┐  │
│  │ Wpisz auto lub porównanie...      │  │
│  │ np. "Škoda Kodiaq Sportline"      │  │
│  │ np. "porównaj kodiaq z tayronem"  │  │
│  └───────────────────────────────────┘  │
│                                         │
│  Ostatnie raporty:                      │
│  • Škoda Kodiaq Sportline 2.0 TSI      │
│  • VW Tayron R-Line Plus 2.0 TSI       │
│                                         │
└─────────────────────────────────────────┘
```

### 2. Flow po wpisaniu prompta
```
User: "kodiaq sportline 2.0 tsi"
  │
  ▼
Backend: parse intent → single car report
  │
  ▼
Cache check: "skoda-kodiaq-*" → miss
  │
  ▼
Stream to frontend:
  { type: "confirm", message: "Będę szukał: Škoda Kodiaq Sportline 2.0 TSI 204KM — szukam?" }
  │
  ▼
User: clicks "Szukaj!" (or modifies)
  │
  ▼
Agent SDK: web research → structured data
  │
  ▼
Stream progress:
  { type: "progress", message: "Szukam specyfikacji..." }
  { type: "progress", message: "Analizuję wyposażenie..." }
  { type: "progress", message: "Generuję raport..." }
  │
  ▼
Save to cache + return report
  │
  ▼
Frontend: redirect to /raport/skoda-kodiaq-sportline-2.0-tsi-204
```

### 3. Flow — comparison
```
User: "porównaj kodiaq z tayronem"
  │
  ▼
Backend: parse intent → comparison (2 cars)
  │
  ▼
Cache check: kodiaq → HIT ✓, tayron → MISS ✗
  │
  ▼
Stream:
  { type: "cache_hit", car: "Škoda Kodiaq Sportline 2.0 TSI" }
  { type: "confirm", message: "Tayron — mam kilka wersji. Którą?",
    options: ["R-Line Plus 2.0 TSI 204KM", "R-Line 1.5 TSI 150KM"] }
  │
  ▼
User: wybiera wersję
  │
  ▼
Agent SDK: researcha brakujące auto
  │
  ▼
Frontend: redirect to /porownaj/skoda-kodiaq-sportline-vs-vw-tayron-r-line-plus
```

## Data Model

```typescript
// Główny model auta — to generuje Agent SDK
interface CarReport {
  // Identity
  slug: string;              // "skoda-kodiaq-sportline-2.0-tsi-204"
  brand: string;             // "ŠKODA"
  model: string;             // "Kodiaq"
  version: string;           // "Sportline"
  engine: string;            // "2.0 TSI 204KM 4×4"
  year: number;              // 2025
  generation: string;        // "NW (2024-)"

  // Specs
  specs: {
    power: string;           // "204 KM"
    torque: string;          // "320 Nm"
    accel: string;           // "7,4 s"
    vmax: string;            // "226 km/h"
    fuel: string;            // "7,7 l/100km"
    co2: string;             // "175 g/km"
    trunk: string;           // "910 l"
    trunkMax: string;        // "2 051 l"
    length: string;          // "4 758 mm"
    width: string;           // "1 864 mm"
    height: string;          // "1 678 mm"
    wheelbase: string;       // "2 789 mm"
    weight: string;          // "~1 780 kg"
    tank: string;            // "58 l"
    turning: string;         // "11,2 m"
    drive: string;           // "4×4"
    gearbox: string;         // "DSG-7"
    wheels: string;          // "19""
    seats: string;           // "7 (2+3+2)"
    warranty: string;        // "3 lata"
    warLimit: string;        // "60 tys. km"
  };

  // Equipment
  equipment: {
    standard: string[];      // Wyposażenie standardowe
    optional: string[];      // Popularne opcje
    highlights: string[];    // Wyróżniki vs konkurencja
  };

  // Pricing (MSRP — publiczne ceny katalogowe)
  pricing: {
    basePrice: number;       // Cena bazowa wersji
    asConfigured?: number;   // Z dodatkami (jeśli dostępne)
    currency: string;        // "PLN"
  };

  // AI analysis
  analysis: {
    pros: string[];          // Zalety
    cons: string[];          // Wady
    bestFor: string;         // "Dla rodzin szukających przestronnego SUV-a..."
    competitors: string[];   // ["VW Tayron", "Hyundai Santa Fe", ...]
  };

  // Meta
  sources: string[];         // URLs źródeł
  createdAt: string;         // ISO date
  confidence: number;        // 0-1, jak pewny jest research
}
```

## Cache Strategy

### Struktura plików
```
cache/
  cars/
    skoda-kodiaq-sportline-2.0-tsi-204.json
    vw-tayron-r-line-plus-2.0-tsi-204.json
  index.json    ← indeks do autocomplete/wyszukiwania
```

### Klucz cache
```
slug = slugify(`${brand}-${model}-${version}-${engine_short}`)
np. "skoda-kodiaq-sportline-2.0-tsi-204"
```

### Cache lookup flow
1. User wpisuje "kodiaq sportline"
2. Backend szuka w index.json po fuzzy match
3. Jeśli >1 match → pyta usera którą wersję
4. Jeśli 1 match → potwierdza i serwuje z cache
5. Jeśli 0 matches → Agent SDK researcha

### Invalidation
- Cache nie wygasa automatycznie (dane aut się nie zmieniają często)
- Opcja "odśwież raport" (re-research) — na przyszłość
- `confidence` field — jeśli < 0.7, sugeruj re-research

## API Design

### Endpoints

```
POST /api/chat
  Body: { message: string, sessionId?: string }
  Response: SSE stream
  Events:
    - { type: "thinking", message: string }
    - { type: "cache_hit", car: CarReport }
    - { type: "confirm", message: string, options?: string[] }
    - { type: "progress", message: string, step: number, total: number }
    - { type: "report", car: CarReport }
    - { type: "comparison", cars: CarReport[], slug: string }
    - { type: "error", message: string }

POST /api/chat/confirm
  Body: { sessionId: string, choice: string }
  Response: SSE stream (kontynuacja)

GET /api/report/:slug
  Response: CarReport JSON (z cache)

GET /api/compare/:slug1/:slug2
  Response: { cars: [CarReport, CarReport], comparison: ComparisonData }

GET /api/cache/search?q=kodiaq
  Response: { results: CacheEntry[] } (do autocomplete)
```

### SSE streaming (nie WebSocket)
- Prostsze, HTTP-native
- User's existing patterns (spolsky-agents) używa streaming for await loop
- Frontend: `EventSource` API lub `fetch` + `ReadableStream`

## Agent SDK Integration

### Research Agent — MCP Tools

```typescript
// tools.ts — narzędzia dla agenta
const tools = [
  tool('search_car_specs', 'Search for car specifications', {
    query: z.string().describe('Car search query, e.g. "Škoda Kodiaq Sportline 2.0 TSI 2025 specs"')
  }, async ({ query }) => {
    // WebSearch → parse results
  }),

  tool('search_car_pricing', 'Search for car pricing in Poland', {
    query: z.string().describe('Car pricing query')
  }, async ({ query }) => {
    // WebSearch → cenniki, konfiguratory
  }),

  tool('search_car_reviews', 'Search for car reviews and comparisons', {
    query: z.string().describe('Car review query')
  }, async ({ query }) => {
    // WebSearch → recenzje, testy
  }),

  tool('save_car_report', 'Save structured car report to cache', {
    report: CarReportSchema
  }, async ({ report }) => {
    // Validate + save to cache/cars/{slug}.json
    // Update index.json
  }),
];
```

### System Prompt (research agent)

```
Jesteś ekspertem motoryzacyjnym. Twoim zadaniem jest zebranie kompletnych,
dokładnych danych o samochodzie.

WAŻNE:
- Dane muszą dotyczyć polskiego rynku (ceny w PLN, wersje dostępne w PL)
- Specyfikacje muszą być z oficjalnych źródeł (producent, autocentrum.pl, auto-data.net)
- Ceny katalogowe z konfiguratorów producenta lub cenników dealerskich
- Wyposażenie standardowe dla danej wersji wyposażenia
- Zalety/wady muszą być obiektywne i oparte na danych

Zbierz dane używając narzędzi search_car_specs, search_car_pricing, search_car_reviews.
Na koniec zapisz raport używając save_car_report.

Jeśli nie jesteś pewien jakiejś danej — oznacz confidence < 1.0 i opisz w sources.
```

### Query pattern (z spolsky-agents)

```typescript
for await (const message of query({
  prompt: `Zbadaj samochód: ${carDescription}`,
  options: {
    systemPrompt: CAR_RESEARCH_PROMPT,
    mcpServers: { 'car-researcher': mcpServer },
    allowedTools: ['search_car_specs', 'search_car_pricing',
                   'search_car_reviews', 'save_car_report'],
    permissionMode: 'bypassPermissions',
    maxTurns: 15,
  },
})) {
  // Stream progress to frontend via SSE
  if (message.type === 'assistant') {
    sseStream.write(`data: ${JSON.stringify({
      type: 'progress', message: extractProgress(message)
    })}\n\n`);
  }
}
```

## Project Structure

```
fajnaporownywarka/
├── package.json              # Workspace root
├── tsconfig.json             # Shared TS config
│
├── frontend/                 # Vite + React
│   ├── package.json
│   ├── vite.config.ts
│   ├── index.html
│   ├── tsconfig.json
│   └── src/
│       ├── main.tsx
│       ├── App.tsx           # Router
│       ├── styles.css        # Global dark theme + animations
│       ├── api/
│       │   └── client.ts     # SSE client, fetch wrapper
│       ├── pages/
│       │   ├── Home.tsx      # Prompt input + recent reports
│       │   ├── Report.tsx    # Single car report
│       │   └── Compare.tsx   # Side-by-side comparison (existing code base)
│       ├── components/
│       │   ├── Prompt.tsx    # Chat-like prompt input
│       │   ├── CarCard.tsx   # Single car overview card
│       │   ├── SpecsTable.tsx
│       │   ├── Equipment.tsx
│       │   ├── LeasingCalc.tsx   # From existing code
│       │   ├── Scorer.tsx        # Weighted scoring ("Decyduj!")
│       │   ├── ProgressStream.tsx # Research progress display
│       │   └── ShareButton.tsx
│       ├── hooks/
│       │   ├── useChat.ts    # SSE streaming hook
│       │   └── useReport.ts  # Fetch cached report
│       └── types/
│           └── car.ts        # CarReport interface
│
├── backend/                  # Express + Agent SDK
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts          # Express server
│       ├── routes/
│       │   ├── chat.ts       # POST /api/chat (SSE)
│       │   └── report.ts     # GET /api/report/:slug
│       ├── agent/
│       │   ├── researcher.ts # Agent SDK query loop
│       │   ├── tools.ts      # MCP tools (search, save)
│       │   ├── prompts.ts    # System prompts
│       │   └── parser.ts     # Parse user intent (single/compare)
│       ├── cache/
│       │   ├── manager.ts    # Read/write/search cache
│       │   └── fuzzy.ts      # Fuzzy search for car names
│       └── types/
│           └── car.ts        # Shared types
│
├── cache/                    # File-based car cache
│   ├── cars/                 # Individual car JSONs
│   └── index.json            # Search index
│
└── docs/
    └── plan.md               # This file
```

## Implementation Steps

### Phase 1: Scaffold (30 min)
1. Init monorepo (npm workspaces)
2. Setup Vite + React frontend with router (react-router-dom)
3. Setup Express backend with TypeScript
4. Configure shared types
5. Dark theme base styles (from existing code)

### Phase 2: Cache + Data Layer (30 min)
1. Define CarReport TypeScript interface
2. Build cache manager (read, write, search, fuzzy match)
3. Seed cache with existing Kodiaq + Tayron data
4. GET /api/report/:slug endpoint
5. GET /api/cache/search endpoint

### Phase 3: Agent SDK Research (1h)
1. Setup MCP tools (search_car_specs, search_car_pricing, search_car_reviews, save_car_report)
2. Write system prompt for car researcher
3. Build intent parser (single car vs comparison)
4. POST /api/chat endpoint with SSE streaming
5. POST /api/chat/confirm for user confirmations
6. Wire Agent SDK query loop → SSE stream

### Phase 4: Frontend — Prompt + Chat (45 min)
1. Home page with prompt input
2. useChat hook (SSE streaming)
3. ProgressStream component (research progress)
4. Confirmation flow (user approves/modifies search)
5. Recent reports list

### Phase 5: Frontend — Reports (1h)
1. Single car Report page (from existing component patterns)
2. CarCard, SpecsTable, Equipment components
3. LeasingCalc component (port existing code to work with dynamic data)
4. Share button (copy URL)

### Phase 6: Frontend — Comparison (45 min)
1. Compare page (adapt existing side-by-side code)
2. Dynamic SpecsTable with winner highlighting
3. Weighted scorer ("Decyduj!" — port existing)
4. "Dodaj auto do porównania" CTA on Report page

### Phase 7: Polish + Deploy (30 min)
1. Loading states, error handling
2. Mobile responsiveness
3. SEO meta tags for shared links
4. Docker setup (backend)
5. Deploy

## URL Structure

```
/                                    → Home (prompt)
/raport/:slug                        → Single car report
  /raport/skoda-kodiaq-sportline-2.0-tsi-204
/porownaj/:slug1-vs-:slug2           → Comparison
  /porownaj/skoda-kodiaq-sportline-vs-vw-tayron-r-line-plus
```

## Key Technical Decisions

| Decision | Choice | Why |
|----------|--------|-----|
| Frontend | Vite + React (not Next.js) | Backend is Express + Agent SDK — Next.js API routes add complexity. Vite is simpler |
| Streaming | SSE (not WebSocket) | HTTP-native, simpler, sufficient for one-way stream |
| Cache | File-based JSON | Simple, no DB needed, easy to inspect/debug, git-friendly |
| Styling | Inline styles (existing pattern) | Consistent with existing code, no build step for CSS |
| Monorepo | npm workspaces | Shared types, single repo, user's existing pattern |
| Agent SDK tools | WebSearch via MCP | Agent does real web research for car data |
| Routing | react-router-dom | Clean URLs, client-side routing, no SSR needed |

## Risks / Unknowns

1. **Agent SDK web search quality** — car specs might be incomplete or inaccurate. Mitigation: validate required fields, set confidence score, allow re-research
2. **Research time** — Agent SDK might take 30-60s per car. Mitigation: SSE progress stream keeps user engaged
3. **Polish market data** — some cars might have limited Polish pricing info. Mitigation: fallback to EU pricing + note
4. **Leasing calculator** — generic calculator vs VWFS-specific rates. For MVP: generic PMT formula, later: per-bank rates
5. **Cache key collisions** — "Kodiaq Sportline" vs "Kodiaq Sportline Plus". Mitigation: fuzzy search + user confirmation

## Questions for User

None — plan is ready for review.
