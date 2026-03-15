import { useState, useCallback } from 'react';
import { streamChat } from '../api/client';
import type { CarReport, SSEEvent } from '../types/car';

interface ChatMessage {
  id: string;
  type: 'user' | 'system';
  content: string;
  event?: SSEEvent;
}

interface SessionData {
  intent: string;
  cars: Array<{ query: string; slug?: string }>;
}

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [result, setResult] = useState<{
    type: 'report' | 'comparison';
    cars: CarReport[];
    slug: string;
  } | null>(null);

  const addMessage = useCallback((msg: Omit<ChatMessage, 'id'>) => {
    setMessages(prev => [...prev, { ...msg, id: Math.random().toString(36).slice(2) + Date.now().toString(36) }]);
  }, []);

  const send = useCallback(async (message: string) => {
    addMessage({ type: 'user', content: message });
    setIsLoading(true);
    setResult(null);

    await streamChat(
      { message },
      (event) => {
        if (event.type === 'session') {
          setSessionData((event as { type: 'session'; data: SessionData }).data);
          return;
        }
        const sseEvent = event as SSEEvent;

        switch (sseEvent.type) {
          case 'thinking':
          case 'progress':
            addMessage({ type: 'system', content: sseEvent.message, event: sseEvent });
            break;
          case 'cache_hit':
            addMessage({ type: 'system', content: `Znaleziono w cache: ${sseEvent.car.brand} ${sseEvent.car.model} ${sseEvent.car.version}` });
            break;
          case 'confirm':
            addMessage({ type: 'system', content: sseEvent.message, event: sseEvent });
            break;
          case 'clarify':
            addMessage({ type: 'system', content: sseEvent.message, event: sseEvent });
            break;
          case 'report':
            setResult({ type: 'report', cars: [sseEvent.car], slug: sseEvent.slug });
            break;
          case 'comparison':
            setResult({ type: 'comparison', cars: sseEvent.cars, slug: sseEvent.slug });
            break;
          case 'error':
            addMessage({ type: 'system', content: `Błąd: ${sseEvent.message}` });
            break;
        }
      },
      () => setIsLoading(false)
    );
  }, [addMessage]);

  const confirm = useCallback(async () => {
    if (!sessionData) return;
    setIsLoading(true);

    addMessage({ type: 'user', content: 'Tak, szukaj!' });

    await streamChat(
      { message: '', confirmed: true, sessionData },
      (event) => {
        const sseEvent = event as SSEEvent;
        switch (sseEvent.type) {
          case 'progress':
            addMessage({ type: 'system', content: sseEvent.message, event: sseEvent });
            break;
          case 'report':
            setResult({ type: 'report', cars: [sseEvent.car], slug: sseEvent.slug });
            break;
          case 'comparison':
            setResult({ type: 'comparison', cars: sseEvent.cars, slug: sseEvent.slug });
            break;
          case 'error':
            addMessage({ type: 'system', content: `Błąd: ${sseEvent.message}` });
            break;
        }
      },
      () => setIsLoading(false)
    );
  }, [sessionData, addMessage]);

  return { messages, isLoading, result, sessionData, send, confirm };
}
