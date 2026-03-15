import { query } from '@anthropic-ai/claude-agent-sdk';
import { INTENT_PARSE_PROMPT } from './prompts.js';

interface ParsedIntent {
  intent: 'single' | 'compare' | 'clarify';
  cars?: Array<{ query: string }>;
  message?: string;
  options?: string[];
}

export async function parseUserIntent(userMessage: string): Promise<ParsedIntent> {
  try {
    let resultText = '';

    for await (const message of query({
      prompt: userMessage,
      options: {
        systemPrompt: INTENT_PARSE_PROMPT,
        maxTurns: 1,
      },
    })) {
      if (message.type === 'assistant') {
        const content = message.message?.content;
        if (Array.isArray(content)) {
          for (const block of content) {
            if (block.type === 'text' && block.text) {
              resultText += block.text;
            }
          }
        }
      }
    }

    // Extract JSON from response
    const jsonMatch = resultText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return { intent: 'clarify', message: 'Nie rozumiem zapytania. Podaj nazwę samochodu lub dwa auta do porównania.' };
    }

    return JSON.parse(jsonMatch[0]) as ParsedIntent;
  } catch (error) {
    console.error('Parser error:', error);
    return { intent: 'clarify', message: 'Wystąpił błąd. Spróbuj ponownie.' };
  }
}
