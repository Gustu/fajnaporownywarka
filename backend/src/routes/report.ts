import { Router } from 'express';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import Fuse from 'fuse.js';
import { getCarBySlug, searchCache, getAllCars } from '../cache/manager.js';

export const reportRouter = Router();

// Models DB for autocomplete
const PROJECT_ROOT = process.env.PROJECT_ROOT || process.cwd();
const MODELS_DB_PATH = join(PROJECT_ROOT, 'cache', 'models-db.json');

interface ModelEntry {
  make: string;
  model: string;
  generation: string;
  engine: string;
  fuel: string;
  years: string;
  url: string;
  label: string;
}

let modelsDb: ModelEntry[] = [];
let modelsFuse: Fuse<ModelEntry> | null = null;

function loadModelsDb() {
  if (!existsSync(MODELS_DB_PATH)) return;
  modelsDb = JSON.parse(readFileSync(MODELS_DB_PATH, 'utf-8'));
  modelsFuse = new Fuse(modelsDb, {
    keys: [
      { name: 'label', weight: 0.3 },
      { name: 'model', weight: 0.4 },
      { name: 'make', weight: 0.2 },
      { name: 'engine', weight: 0.1 },
    ],
    threshold: 0.25,
    ignoreLocation: true,
    minMatchCharLength: 2,
  });
  console.log(`📋 Models DB loaded: ${modelsDb.length} entries`);
}

loadModelsDb();

// Search models for autocomplete — returns grouped by model+generation
reportRouter.get('/models/search', (req, res) => {
  const q = (req.query.q as string) || '';
  const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);

  if (!q || q.length < 2 || !modelsFuse) {
    res.json({ results: [] });
    return;
  }

  // Search broadly then group by make+model+generation
  const raw = modelsFuse.search(q, { limit: 150 }).map(r => r.item);

  // Step 1: group by make+model
  const byModel = new Map<string, Map<string, {
    generation: string;
    years: string;
    fuels: string[];
    engines: { name: string; fuel: string }[];
  }>>();

  for (const entry of raw) {
    const modelKey = `${entry.make}|${entry.model}`;
    if (!byModel.has(modelKey)) byModel.set(modelKey, new Map());
    const gens = byModel.get(modelKey)!;

    const genKey = entry.generation;
    if (!gens.has(genKey)) {
      gens.set(genKey, { generation: genKey, years: '', fuels: [], engines: [] });
    }
    const g = gens.get(genKey)!;
    if (!g.fuels.includes(entry.fuel)) g.fuels.push(entry.fuel);
    // Group by engine type (strip power figures like 150KM, 193KM)
    const engineType = entry.engine.replace(/\s*\d+KM$/i, '').trim();
    if (!g.engines.find(e => e.name === engineType && e.fuel === entry.fuel)) {
      g.engines.push({ name: engineType, fuel: entry.fuel });
    }

    // Compute widest year range for this generation
    const entryYears = entry.years.match(/\d{4}/g)?.map(Number) || [];
    const currentYears = g.years.match(/\d{4}/g)?.map(Number) || [];
    const allYears = [...entryYears, ...currentYears];
    if (allYears.length > 0) {
      const min = Math.min(...allYears);
      const max = Math.max(...allYears);
      g.years = entry.years.includes('od') || max >= 2026
        ? `od ${min}` : `${min}-${max}`;
    }
  }

  // Flatten to array of models with their generations
  const results: Array<{
    make: string;
    model: string;
    label: string;
    generations: Array<{
      generation: string;
      years: string;
      fuels: string[];
      engines: { name: string; fuel: string }[];
    }>;
  }> = [];

  for (const [modelKey, gens] of byModel) {
    const [make, model] = modelKey.split('|');
    const generations = [...gens.values()].sort((a, b) => {
      // Sort by newest first
      const aYear = Math.max(...(a.years.match(/\d{4}/g)?.map(Number) || [0]));
      const bYear = Math.max(...(b.years.match(/\d{4}/g)?.map(Number) || [0]));
      return bYear - aYear;
    });
    results.push({ make, model, label: `${make} ${model}`, generations });
  }

  res.json({ results: results.slice(0, limit) });
});

// Get single car report
reportRouter.get('/report/:slug', (req, res) => {
  const car = getCarBySlug(req.params.slug);
  if (!car) {
    res.status(404).json({ error: 'Raport nie znaleziony' });
    return;
  }
  res.json(car);
});

// Compare two cars
reportRouter.get('/compare/:slug1/:slug2', (req, res) => {
  const car1 = getCarBySlug(req.params.slug1);
  const car2 = getCarBySlug(req.params.slug2);

  if (!car1 || !car2) {
    res.status(404).json({ error: 'Jeden lub oba raporty nie znalezione' });
    return;
  }

  res.json({ cars: [car1, car2] });
});

// Search cache
reportRouter.get('/cache/search', (req, res) => {
  const q = (req.query.q as string) || '';
  const results = q ? searchCache(q) : getAllCars();
  res.json({ results });
});

// List all cached cars
reportRouter.get('/cache/all', (_req, res) => {
  res.json({ cars: getAllCars() });
});
