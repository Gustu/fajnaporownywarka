import type { SSEEvent } from '../types/car';

export async function streamChat(
  body: { message: string; confirmed?: boolean; sessionData?: unknown },
  onEvent: (event: SSEEvent | { type: 'session'; data: unknown }) => void,
  onDone: () => void
) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok || !response.body) {
    onEvent({ type: 'error', message: 'Błąd połączenia z serwerem' });
    onDone();
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        try {
          const event = JSON.parse(line.slice(6));
          onEvent(event);
        } catch {
          // skip malformed
        }
      }
    }
  }

  onDone();
}

export async function fetchReport(slug: string) {
  const res = await fetch(`/api/report/${slug}`);
  if (!res.ok) return null;
  return res.json();
}

export async function fetchComparison(slug1: string, slug2: string) {
  const res = await fetch(`/api/compare/${slug1}/${slug2}`);
  if (!res.ok) return null;
  return res.json();
}

export async function fetchCachedCars() {
  const res = await fetch('/api/cache/all');
  if (!res.ok) return [];
  const data = await res.json();
  return data.cars || [];
}

export async function searchCars(q: string) {
  const res = await fetch(`/api/cache/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}

export interface EngineOption {
  name: string;
  fuel: string;
}

export interface GenerationOption {
  generation: string;
  years: string;
  fuels: string[];
  engines: EngineOption[];
}

export interface ModelResult {
  make: string;
  model: string;
  label: string;
  generations: GenerationOption[];
}

export async function searchModels(q: string): Promise<ModelResult[]> {
  if (q.length < 2) return [];
  const res = await fetch(`/api/models/search?q=${encodeURIComponent(q)}&limit=6`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
}
