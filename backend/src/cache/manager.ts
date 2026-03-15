import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import Fuse from 'fuse.js';
import type { CarReport, CacheIndex } from '../types/car.js';

const PROJECT_ROOT = process.env.PROJECT_ROOT || process.cwd();
const CACHE_DIR = join(PROJECT_ROOT, 'cache', 'cars');
const INDEX_PATH = join(PROJECT_ROOT, 'cache', 'index.json');

// Ensure cache dirs exist
mkdirSync(CACHE_DIR, { recursive: true });

function loadIndex(): CacheIndex {
  if (!existsSync(INDEX_PATH)) {
    const empty: CacheIndex = { cars: [] };
    writeFileSync(INDEX_PATH, JSON.stringify(empty, null, 2));
    return empty;
  }
  return JSON.parse(readFileSync(INDEX_PATH, 'utf-8'));
}

function saveIndex(index: CacheIndex) {
  writeFileSync(INDEX_PATH, JSON.stringify(index, null, 2));
}

export function getCarBySlug(slug: string): CarReport | null {
  const filePath = join(CACHE_DIR, `${slug}.json`);
  if (!existsSync(filePath)) return null;
  return JSON.parse(readFileSync(filePath, 'utf-8'));
}

export function saveCarReport(report: CarReport): void {
  const filePath = join(CACHE_DIR, `${report.slug}.json`);
  writeFileSync(filePath, JSON.stringify(report, null, 2));

  // Update index
  const index = loadIndex();
  const existing = index.cars.findIndex(c => c.slug === report.slug);
  const entry = {
    slug: report.slug,
    brand: report.brand,
    model: report.model,
    version: report.version,
    engine: report.engine,
    label: `${report.brand} ${report.model} ${report.version} ${report.engine}`,
  };
  if (existing >= 0) {
    index.cars[existing] = entry;
  } else {
    index.cars.push(entry);
  }
  saveIndex(index);
}

export function searchCache(query: string): CacheIndex['cars'] {
  const index = loadIndex();
  if (!query || index.cars.length === 0) return index.cars;

  const fuse = new Fuse(index.cars, {
    keys: ['brand', 'model', 'version', 'engine', 'label'],
    threshold: 0.4,
    ignoreLocation: true,
  });

  return fuse.search(query).map(r => r.item);
}

export function getAllCars(): CacheIndex['cars'] {
  return loadIndex().cars;
}
