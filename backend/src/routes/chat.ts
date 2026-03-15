import { Router } from 'express';
import { parseUserIntent } from '../agent/parser.js';
import { researchCar } from '../agent/researcher.js';
import { searchCache, getCarBySlug } from '../cache/manager.js';
import type { Response } from 'express';

export const chatRouter = Router();

function sendSSE(res: Response, event: Record<string, unknown>) {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

function setupSSE(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
}

chatRouter.post('/chat', async (req, res) => {
  const { message, confirmed, sessionData } = req.body as {
    message: string;
    confirmed?: boolean;
    sessionData?: { intent: string; cars: Array<{ query: string; slug?: string }> };
  };

  setupSSE(res);

  try {
    // If user confirmed a previous search, run the research
    if (confirmed && sessionData) {
      await handleConfirmed(sessionData, res);
      res.end();
      return;
    }

    // Parse intent
    sendSSE(res, { type: 'thinking', message: 'Analizuję zapytanie...' });
    const intent = await parseUserIntent(message);

    if (intent.intent === 'clarify') {
      sendSSE(res, { type: 'clarify', message: intent.message!, options: intent.options });
      res.end();
      return;
    }

    // Process each car — check cache first
    const cars = intent.cars || [];
    const results: Array<{ query: string; slug?: string; cached: boolean }> = [];

    for (const car of cars) {
      const cached = searchCache(car.query);
      if (cached.length === 1) {
        // Exact match
        sendSSE(res, { type: 'cache_hit', car: getCarBySlug(cached[0].slug)! });
        results.push({ query: car.query, slug: cached[0].slug, cached: true });
      } else if (cached.length > 1) {
        // Multiple matches — ask user
        sendSSE(res, {
          type: 'clarify',
          message: `Znalazłem kilka wersji dla "${car.query}". Którą wybrać?`,
          options: cached.map(c => c.label),
        });
        res.end();
        return;
      } else {
        // No cache — need research
        results.push({ query: car.query, cached: false });
      }
    }

    // Check if we need to research anything
    const needsResearch = results.filter(r => !r.cached);

    if (needsResearch.length === 0) {
      // All from cache — return results
      if (intent.intent === 'single' && results[0].slug) {
        const car = getCarBySlug(results[0].slug)!;
        sendSSE(res, { type: 'report', car, slug: results[0].slug });
      } else if (intent.intent === 'compare' && results[0].slug && results[1]?.slug) {
        const car1 = getCarBySlug(results[0].slug)!;
        const car2 = getCarBySlug(results[1].slug)!;
        sendSSE(res, {
          type: 'comparison',
          cars: [car1, car2],
          slug: `${results[0].slug}-vs-${results[1].slug}`,
        });
      }
    } else {
      // Need to research — ask for confirmation
      const toResearch = needsResearch.map(r => r.query).join(', ');
      sendSSE(res, {
        type: 'confirm',
        message: `Będę szukał danych o: ${toResearch}. Szukam?`,
        searchQuery: toResearch,
      });

      // Send session data so frontend can confirm
      sendSSE(res, {
        type: 'session',
        data: { intent: intent.intent, cars: results.map(r => ({ query: r.query, slug: r.slug })) },
      });
    }

    res.end();
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    sendSSE(res, { type: 'error', message: msg });
    res.end();
  }
});

async function handleConfirmed(
  sessionData: { intent: string; cars: Array<{ query: string; slug?: string }> },
  res: Response
) {
  const resolvedSlugs: string[] = [];

  for (const car of sessionData.cars) {
    if (car.slug) {
      // Already cached
      resolvedSlugs.push(car.slug);
    } else {
      // Research this car
      const slug = await researchCar(car.query, res);
      if (slug) {
        resolvedSlugs.push(slug);
      } else {
        sendSSE(res, { type: 'error', message: `Nie udało się zebrać danych o: ${car.query}` });
        return;
      }
    }
  }

  // Return results
  if (sessionData.intent === 'single' && resolvedSlugs[0]) {
    const car = getCarBySlug(resolvedSlugs[0]);
    if (car) {
      sendSSE(res, { type: 'report', car, slug: resolvedSlugs[0] });
    }
  } else if (sessionData.intent === 'compare' && resolvedSlugs.length === 2) {
    const car1 = getCarBySlug(resolvedSlugs[0]);
    const car2 = getCarBySlug(resolvedSlugs[1]);
    if (car1 && car2) {
      sendSSE(res, {
        type: 'comparison',
        cars: [car1, car2],
        slug: `${resolvedSlugs[0]}-vs-${resolvedSlugs[1]}`,
      });
    }
  }
}
