export interface CarSpecs {
  power: string;
  torque: string;
  accel: string;
  vmax: string;
  fuel: string;
  co2: string;
  trunk: string;
  trunkMax: string;
  length: string;
  width: string;
  height: string;
  wheelbase: string;
  weight: string;
  tank: string;
  turning: string;
  drive: string;
  gearbox: string;
  wheels: string;
  seats: string;
  warranty: string;
  warLimit: string;
}

export interface CarEquipment {
  standard: string[];
  optional: string[];
  highlights: string[];
}

export interface CarPricing {
  basePrice: number;
  asConfigured?: number;
  currency: string;
}

export interface CarAnalysis {
  pros: string[];
  cons: string[];
  bestFor: string;
  competitors: string[];
}

export interface CarReport {
  slug: string;
  brand: string;
  model: string;
  version: string;
  engine: string;
  year: number;
  generation: string;
  specs: CarSpecs;
  equipment: CarEquipment;
  pricing: CarPricing;
  analysis: CarAnalysis;
  sources: string[];
  createdAt: string;
  confidence: number;
}

export interface CacheIndex {
  cars: Array<{
    slug: string;
    brand: string;
    model: string;
    version: string;
    engine: string;
    label: string;
  }>;
}

export type SSEEvent =
  | { type: 'thinking'; message: string }
  | { type: 'cache_hit'; car: CarReport }
  | { type: 'confirm'; message: string; options?: string[]; searchQuery?: string }
  | { type: 'progress'; message: string; step?: number; total?: number }
  | { type: 'report'; car: CarReport; slug: string }
  | { type: 'comparison'; cars: CarReport[]; slug: string }
  | { type: 'clarify'; message: string; options?: string[] }
  | { type: 'error'; message: string };
