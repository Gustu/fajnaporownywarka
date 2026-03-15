import { query } from '@anthropic-ai/claude-agent-sdk';
import type { Response } from 'express';
import { createResearchServer, ALLOWED_TOOLS } from './tools.js';
import { CAR_RESEARCH_PROMPT } from './prompts.js';
import { getCarBySlug } from '../cache/manager.js';

function sendSSE(res: Response, event: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

export async function researchCar(carQuery: string, res: Response): Promise<string | null> {
  const mcpServer = createResearchServer();

  sendSSE(res, { type: 'progress', message: `Szukam danych: ${carQuery}...`, step: 1, total: 4 });

  try {
    let lastSlug: string | null = null;

    for await (const message of query({
      prompt: `Zbadaj samochód i wygeneruj kompletny raport: ${carQuery}

Szukaj danych na polskim rynku. Użyj narzędzi search_car_specs, search_car_pricing, search_car_reviews,
a na końcu zapisz raport save_car_report.

Slug powinien mieć format: marka-model-wersja-silnik (np. "skoda-kodiaq-sportline-2.0-tsi-204").
Użyj małych liter, zamień spacje na myślniki.`,
      options: {
        systemPrompt: CAR_RESEARCH_PROMPT,
        mcpServers: { 'car-researcher': mcpServer },
        allowedTools: ALLOWED_TOOLS,
        permissionMode: 'bypassPermissions',
        maxTurns: 15,
      },
    })) {
      if (message.type === 'assistant') {
        // Extract text content for progress
        const content = message.message?.content;
        if (Array.isArray(content)) {
          for (const block of content) {
            if (block.type === 'text' && block.text) {
              // Look for progress indicators
              const text = block.text;
              if (text.includes('specyfikacj') || text.includes('specs')) {
                sendSSE(res, { type: 'progress', message: 'Analizuję specyfikację techniczną...', step: 2, total: 4 });
              } else if (text.includes('cen') || text.includes('pricing')) {
                sendSSE(res, { type: 'progress', message: 'Sprawdzam ceny i konfiguracje...', step: 3, total: 4 });
              } else if (text.includes('raport') || text.includes('zapisuj')) {
                sendSSE(res, { type: 'progress', message: 'Generuję raport...', step: 4, total: 4 });
              }
            }
            // Check if tool_use is save_car_report to extract slug
            if (block.type === 'tool_use' && block.name === 'save_car_report') {
              const input = block.input as Record<string, unknown>;
              console.log('save_car_report input keys:', Object.keys(input));
              // Try direct path
              const report = input?.report as Record<string, unknown> | undefined;
              if (report?.slug) {
                lastSlug = report.slug as string;
              } else {
                // Try finding slug anywhere in input
                const json = JSON.stringify(input);
                const slugMatch = json.match(/"slug"\s*:\s*"([^"]+)"/);
                if (slugMatch) {
                  lastSlug = slugMatch[1];
                  console.log('Found slug via fallback:', lastSlug);
                } else {
                  console.log('Could not find slug in save_car_report input:', json.slice(0, 200));
                }
              }
            }
          }
        }
      }
    }

    // Fallback: if slug not captured from message stream, check cache for recent saves
    if (!lastSlug) {
      console.log('Slug not found in message stream, checking cache...');
      const { getAllCars } = await import('../cache/manager.js');
      const allCars = getAllCars();
      const queryLower = carQuery.toLowerCase();
      const match = allCars.find(c => queryLower.includes(c.model.toLowerCase()) || c.label.toLowerCase().includes(queryLower));
      if (match) {
        lastSlug = match.slug;
        console.log('Found slug in cache:', lastSlug);
      }
    }

    return lastSlug;
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    sendSSE(res, { type: 'error', message: `Błąd researchu: ${msg}` });
    return null;
  }
}
