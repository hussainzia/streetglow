import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientMessage, StreetState } from './types';

export type ConnectionStatus = 'connecting' | 'live' | 'offline';

/** Turn "http://host:3000" (or a bare host) into the server's WebSocket URL. */
export function toWebSocketUrl(serverUrl: string): string {
  const trimmed = serverUrl.trim().replace(/\/+$/, '');
  const withProto = /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return `${withProto.replace(/^http/i, 'ws')}/ws`;
}

/** Live connection to a StreetGlow server, with automatic reconnect. */
export function useStreetGlow(serverUrl: string) {
  const [state, setState] = useState<StreetState | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const open = () => {
      if (cancelled) return;
      setStatus('connecting');
      const ws = new WebSocket(toWebSocketUrl(serverUrl));
      socket.current = ws;
      ws.onopen = () => {
        setStatus('live');
        setError(null);
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'state') setState(msg.data as StreetState);
          else if (msg.type === 'error') setError(msg.error);
        } catch {
          // ignore malformed frames
        }
      };
      ws.onerror = () => setError(`Can't reach ${serverUrl}`);
      ws.onclose = () => {
        if (cancelled) return;
        setStatus('offline');
        retry = setTimeout(open, 2000);
      };
    };

    open();
    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
      socket.current?.close();
    };
  }, [serverUrl]);

  const send = useCallback((message: ClientMessage) => {
    const ws = socket.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
  }, []);

  return { state, status, error, send };
}
