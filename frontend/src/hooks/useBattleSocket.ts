"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { getWebSocketAuthToken } from "@/lib/api";
import { API_ORIGIN } from "@/lib/api-origin.mjs";

export type BattleSocketEvent =
  | "player_joined"
  | "player_left"
  | "battle_started"
  | "battle_finished"
  | "submission"
  | "score_updated"
  | "timer_updated"
  | "state_sync"
  | "forfeit"
  | "chat"
  | "system"
  | string;

export interface BattleSocketMessage {
  event: BattleSocketEvent;
  data: Record<string, unknown>;
}

export interface UseBattleSocketOptions {
  battleId: string;
  onMessage?: (msg: BattleSocketMessage) => void;
  maxRetries?: number;
}

export interface UseBattleSocketReturn {
  connected: boolean;
  sendEvent: (event: string, data: Record<string, unknown>) => void;
  lastMessage: BattleSocketMessage | null;
}

function buildWsUrl(battleId: string): string {
  const wsBase = API_ORIGIN.replace(/^http/, "ws");
  return new URL(`${wsBase}/api/v1/battle/ws/${battleId}`).toString();
}

export function useBattleSocket({
  battleId,
  onMessage,
  maxRetries = 5,
}: UseBattleSocketOptions): UseBattleSocketReturn {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const wsRef = useRef<WebSocket | null>(null);
  const connectGeneration = useRef(0);
  const retryCount = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handshake = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<BattleSocketMessage | null>(null);

  // Stable callback ref
  const onMessageRef = useRef(onMessage);
  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  const connect = useCallback(async () => {
    if (!battleId || !isAuthenticated) {
      setConnected(false);
      return;
    }
    const generation = ++connectGeneration.current;
    setConnected(false);

    function retry() {
      if (generation !== connectGeneration.current) return;
      if (handshake.current) clearTimeout(handshake.current);
      ++connectGeneration.current;
      setConnected(false);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
      if (retryCount.current >= maxRetries) return;
      const delay = Math.min(1000 * 2 ** retryCount.current, 30000);
      retryCount.current += 1;
      retryTimer.current = setTimeout(connect, delay);
    }
    // Cover both token acquisition and a socket that opens without a snapshot.
    handshake.current = setTimeout(retry, 10000);

    // Close existing socket if any
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
    }

    let token: string | null;
    try {
      token = await getWebSocketAuthToken();
    } catch {
      return retry();
    }
    if (generation !== connectGeneration.current) return;
    if (!token) return retry();

    let ws: WebSocket;
    try {
      ws = new WebSocket(buildWsUrl(battleId));
    } catch {
      return retry();
    }

    wsRef.current = ws;

    ws.onopen = () => {
      if (generation !== connectGeneration.current) return;
      ws.send(JSON.stringify({ event: "authenticate", data: { token } }));
    };

    ws.onmessage = (ev) => {
      if (generation !== connectGeneration.current) return;
      try {
        const msg: BattleSocketMessage = JSON.parse(ev.data);
        if (msg.event === "state_sync") {
          if (handshake.current) clearTimeout(handshake.current);
          retryCount.current = 0;
          setConnected(true);
        }
        setLastMessage(msg);
        onMessageRef.current?.(msg);
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = retry;

    ws.onerror = () => {
      // onerror is followed by onclose, so reconnection is handled there
    };
  }, [battleId, isAuthenticated, user?.id, maxRetries]);

  useEffect(() => {
    retryCount.current = 0;
    setLastMessage(null);
    void connect();
    return () => {
      connectGeneration.current += 1;
      setConnected(false);
      if (handshake.current) clearTimeout(handshake.current);
      if (retryTimer.current) clearTimeout(retryTimer.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  const sendEvent = useCallback((event: string, data: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ event, data }));
  }, []);

  return { connected, sendEvent, lastMessage };
}
