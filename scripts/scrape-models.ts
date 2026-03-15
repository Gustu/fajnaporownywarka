#!/usr/bin/env node --import tsx
/**
 * Scrapes car model list from AutoCentrum.pl sitemap
 * One HTTP request to get all URLs, then parse them into a model database
 * Output: cache/models-db.json
 * Run weekly: npx tsx scripts/scrape-models.ts
 */

import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT = join(__dirname, '..', 'cache', 'models-db.json');
const SITEMAP_URL = 'https://www.autocentrum.pl/sitemap/daneTechniczne.xml';

const MAKES = new Set([
  'audi', 'bmw', 'citroen', 'cupra', 'dacia', 'ds', 'fiat', 'ford',
  'honda', 'hyundai', 'jeep', 'kia', 'lexus', 'mazda', 'mercedes',
  'mg', 'mini', 'mitsubishi', 'nissan', 'opel', 'peugeot', 'renault',
  'seat', 'skoda', 'subaru', 'suzuki', 'tesla', 'toyota', 'volkswagen', 'volvo',
]);

interface CarEntry {
  make: string;
  model: string;
  generation: string;
  bodyType: string;
  engine: string;
  fuel: string;
  years: string;
  url: string;
  label: string;
}

function capitalize(s: string): string {
  const special: Record<string, string> = {
    'bmw': 'BMW', 'ds': 'DS', 'mg': 'MG', 'mini': 'MINI',
    'mercedes': 'Mercedes', 'volkswagen': 'Volkswagen',
  };
  return special[s] || s.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function parseFuel(slug: string): string {
  if (slug.startsWith('silnik-elektryczny')) return 'elektryczny';
  if (slug.includes('hybrydowy') && slug.includes('plug-in')) return 'PHEV';
  if (slug.includes('hybrydowy')) return 'hybryda';
  if (slug.startsWith('silnik-diesla')) return 'diesel';
  if (slug.startsWith('silnik-benzynowy')) return 'benzyna';
  return 'inny';
}

function parseEngineName(slug: string): string {
  return slug
    .replace(/^silnik-[a-z-]*?-(\d)/, '$1')
    .replace(/-od-\d{4}\/?$/, '')
    .replace(/-\d{4}-\d{4}\/?$/, '')
    .replace(/-/g, ' ')
    .toUpperCase()
    .trim();
}

function parseYears(slug: string): string {
  const od = slug.match(/od-(\d{4})/);
  if (od) return `od ${od[1]}`;
  const range = slug.match(/(\d{4})-(\d{4})/);
  if (range) return `${range[1]}-${range[2]}`;
  // Single year at end: "90km-2015"
  const single = slug.match(/(\d{4})\/?$/);
  if (single) return single[1];
  return '';
}

function yearOk(slug: string): boolean {
  const years = slug.match(/(20\d{2})/g)?.map(Number) || [];
  if (years.length === 0) return false;
  return years.some(y => y >= 2015);
}

async function main() {
  console.log('🚗 Fetching AutoCentrum sitemap...');

  const res = await fetch(SITEMAP_URL, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; fajnaporownywarka/1.0)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();

  // Extract all URLs from sitemap
  const urls: string[] = [];
  let m;
  const re = /<loc>([^<]+)<\/loc>/g;
  while ((m = re.exec(xml)) !== null) urls.push(m[1]);

  console.log(`📄 ${urls.length} total URLs in sitemap`);

  // Filter: only engine spec pages (silnik-*) for target makes, 2015+
  // URL pattern: /dane-techniczne/{make}/{model}/{gen}/{body}/silnik-{...}/
  const engineUrls = urls.filter(url => {
    if (!url.includes('/silnik-')) return false;
    const parts = url.replace('https://www.autocentrum.pl/dane-techniczne/', '').split('/').filter(Boolean);
    if (parts.length < 3) return false; // need at least make/model/engine
    const make = parts[0];
    if (!MAKES.has(make)) return false;
    const engineSlug = parts[parts.length - 1];
    return yearOk(engineSlug);
  });

  console.log(`🎯 ${engineUrls.length} engine variants (2015+, target makes)`);

  // Parse into entries
  const entries: CarEntry[] = engineUrls.map(url => {
    const parts = url.replace('https://www.autocentrum.pl/dane-techniczne/', '').split('/').filter(Boolean);
    const makeSlug = parts[0];
    const modelSlug = parts[1];
    const engineSlug = parts[parts.length - 1];
    const genSlug = parts.length >= 4 ? parts[2] : '';
    const bodySlug = parts.length >= 5 ? parts[3] : (parts.length >= 4 ? parts[2] : '');

    const make = capitalize(makeSlug);
    const model = capitalize(modelSlug);
    const engine = parseEngineName(engineSlug);
    const fuel = parseFuel(engineSlug);
    const years = parseYears(engineSlug);

    return {
      make,
      model,
      generation: genSlug.toUpperCase(),
      bodyType: bodySlug,
      engine,
      fuel,
      years,
      url: `/dane-techniczne/${parts.join('/')}/`,
      label: `${make} ${model} ${engine} (${fuel}, ${years})`,
    };
  });

  // Deduplicate by label (same engine in different body types)
  const seen = new Map<string, CarEntry>();
  for (const e of entries) {
    if (!seen.has(e.label)) seen.set(e.label, e);
  }
  const deduped = [...seen.values()];

  // Sort by make, model, years
  deduped.sort((a, b) => a.label.localeCompare(b.label, 'pl'));
  const entries2 = deduped;

  if (!existsSync(dirname(OUTPUT))) mkdirSync(dirname(OUTPUT), { recursive: true });
  writeFileSync(OUTPUT, JSON.stringify(entries2, null, 2));

  // Stats
  const makes = new Set(entries2.map(e => e.make));
  const models = new Set(entries2.map(e => `${e.make} ${e.model}`));
  console.log(`\n📊 ${entries2.length} engine variants (${entries.length - entries2.length} duplicates removed)`);
  console.log(`🏭 ${makes.size} makes, ${models.size} models`);
  console.log(`💾 Saved to ${OUTPUT}`);
}

main().catch(console.error);
