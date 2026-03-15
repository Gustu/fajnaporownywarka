import { tool, createSdkMcpServer } from '@anthropic-ai/claude-agent-sdk';
import { z } from 'zod';
import { saveCarReport } from '../cache/manager.js';
import type { CarReport } from '../types/car.js';

const searchCarSpecs = tool(
  'search_car_specs',
  'Search for car technical specifications (power, torque, dimensions, fuel consumption, etc.)',
  { query: z.string().describe('Search query, e.g. "Škoda Kodiaq Sportline 2.0 TSI 2025 specyfikacja techniczna"') },
  async ({ query }) => {
    // Agent SDK will use WebSearch tool internally
    return {
      content: [{ type: 'text' as const, text: `Search for: ${query}\n\nUse the WebSearch tool to find this information.` }],
    };
  }
);

const searchCarPricing = tool(
  'search_car_pricing',
  'Search for car pricing in Poland (MSRP, configurator prices, dealer offers)',
  { query: z.string().describe('Search query, e.g. "Škoda Kodiaq 2025 cena cennik Polska"') },
  async ({ query }) => {
    return {
      content: [{ type: 'text' as const, text: `Search for: ${query}\n\nUse the WebSearch tool to find this information.` }],
    };
  }
);

const searchCarReviews = tool(
  'search_car_reviews',
  'Search for car reviews, comparisons, pros and cons',
  { query: z.string().describe('Search query, e.g. "Škoda Kodiaq 2025 test recenzja opinia"') },
  async ({ query }) => {
    return {
      content: [{ type: 'text' as const, text: `Search for: ${query}\n\nUse the WebSearch tool to find this information.` }],
    };
  }
);

const CarReportSchema = z.object({
  slug: z.string(),
  brand: z.string(),
  model: z.string(),
  version: z.string(),
  engine: z.string(),
  year: z.number(),
  generation: z.string(),
  specs: z.object({
    power: z.string(),
    torque: z.string(),
    accel: z.string(),
    vmax: z.string(),
    fuel: z.string(),
    co2: z.string(),
    trunk: z.string(),
    trunkMax: z.string(),
    length: z.string(),
    width: z.string(),
    height: z.string(),
    wheelbase: z.string(),
    weight: z.string(),
    tank: z.string(),
    turning: z.string(),
    drive: z.string(),
    gearbox: z.string(),
    wheels: z.string(),
    seats: z.string(),
    warranty: z.string(),
    warLimit: z.string(),
  }),
  equipment: z.object({
    standard: z.array(z.string()),
    optional: z.array(z.string()),
    highlights: z.array(z.string()),
  }),
  pricing: z.object({
    basePrice: z.number(),
    asConfigured: z.number().optional(),
    currency: z.string(),
  }),
  analysis: z.object({
    pros: z.array(z.string()),
    cons: z.array(z.string()),
    bestFor: z.string(),
    competitors: z.array(z.string()),
  }),
  sources: z.array(z.string()),
  createdAt: z.string(),
  confidence: z.number(),
});

const saveReport = tool(
  'save_car_report',
  'Save a structured car report to the database. Call this after gathering all specs, pricing, and reviews.',
  { report: CarReportSchema },
  async ({ report }) => {
    saveCarReport(report as CarReport);
    return {
      content: [{ type: 'text' as const, text: `Raport zapisany: ${report.brand} ${report.model} ${report.version} (${report.slug})` }],
    };
  }
);

export function createResearchServer() {
  return createSdkMcpServer({
    name: 'car-researcher',
    tools: [searchCarSpecs, searchCarPricing, searchCarReviews, saveReport],
  });
}

export const ALLOWED_TOOLS = [
  'search_car_specs',
  'search_car_pricing',
  'search_car_reviews',
  'save_car_report',
  'WebSearch',
  'WebFetch',
];
