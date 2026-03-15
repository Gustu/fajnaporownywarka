# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**fajnaporownywarka** — AI-powered car comparison tool for the Polish market. Users enter a prompt (car name or comparison request), the backend uses Claude Agent SDK to research car data via web search, generates structured reports (CarReport), caches them as JSON files, and streams progress to the frontend via SSE.

Language: Polish UI, Polish market data (prices in PLN). Code and comments are mixed Polish/English.

## Commands

```bash
# Install dependencies (npm workspaces — installs both frontend and backend)
npm install

# Run both frontend and backend in dev mode
npm run dev

# Run individually
npm run dev -w backend    # Express on :3457 (tsx watch)
npm run dev -w frontend   # Vite on :5173 (proxies /api → :3457)

# Build
npm run build             # Builds backend (tsc) then frontend (vite build)
```

No test framework is configured yet.

## Architecture

Monorepo with npm workspaces: `frontend/` and `backend/`. Shared TypeScript config at root.

### Backend (Express + Claude Agent SDK)

- **Entry**: `backend/src/index.ts` — Express server on port 3457
- **Routes**: `routes/chat.ts` (POST /api/chat — SSE stream), `routes/report.ts` (GET /api/report/:slug, GET /api/cache/*)
- **Agent pipeline**: `agent/parser.ts` parses user intent (single car vs comparison) → `agent/researcher.ts` runs Agent SDK `query()` loop with MCP tools → streams SSE events back to client
- **MCP tools** (`agent/tools.ts`): `search_car_specs`, `search_car_pricing`, `search_car_reviews`, `save_car_report` — created via `createSdkMcpServer`
- **Cache** (`cache/manager.ts`): File-based JSON cache in `cache/cars/*.json` with `cache/index.json` as search index. Uses Fuse.js for fuzzy matching.

### Frontend (Vite + React 19 + react-router-dom)

- **Routes**: `/` (Home — prompt input), `/raport/:slug` (single car report), `/porownaj/:slug1/:slug2` (side-by-side comparison)
- **SSE client** (`api/client.ts`): Uses fetch + ReadableStream to parse SSE events (not EventSource)
- **Styling**: Inline styles, dark theme
- Vite proxies `/api` requests to backend at `127.0.0.1:3457`

### Data Flow

User prompt → POST /api/chat → parser determines intent → cache lookup (fuzzy) → if miss: Agent SDK researches via web search → saves CarReport JSON to cache → SSE streams progress/result to frontend → frontend redirects to report page

### Key Types

`CarReport` interface (defined in both `backend/src/types/car.ts` and `frontend/src/types/car.ts`) is the central data model — contains specs, equipment, pricing, AI analysis, sources, and confidence score. The Zod schema in `agent/tools.ts` must stay in sync with this interface.
