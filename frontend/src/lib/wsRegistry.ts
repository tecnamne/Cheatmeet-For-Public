/**
 * Центральный реестр WebSocket подключений.
 * Позволяет:
 *  - предотвратить дубли подключения (channel+sessionId)
 *  - централизованно закрыть все сокеты (используется при logout)
 *  - предоставить отладочную информацию
 */

export type WsChannel = "chat" | "transcription" | "candidate";

interface RegisteredSocket {
  key: string;
  channel: WsChannel;
  sessionId: string;
  ws: WebSocket;
  createdAt: number;
  lastActivityAt: number;
}

class WsRegistry {
  private sockets: Map<string, RegisteredSocket> = new Map();

  private buildKey(channel: WsChannel, sessionId: string) {
    return `${channel}:${sessionId}`;
  }

  has(channel: WsChannel, sessionId: string): boolean {
    return this.sockets.has(this.buildKey(channel, sessionId));
  }

  get(channel: WsChannel, sessionId: string): RegisteredSocket | undefined {
    return this.sockets.get(this.buildKey(channel, sessionId));
  }

  register(
    channel: WsChannel,
    sessionId: string,
    ws: WebSocket,
  ): RegisteredSocket {
    const key = this.buildKey(channel, sessionId);
    const existing = this.sockets.get(key);
    if (
      existing &&
      existing.ws.readyState !== WebSocket.CLOSED &&
      existing.ws.readyState !== WebSocket.CLOSING
    ) {
      // Закрываем старый перед заменой (defensive)
      try {
        existing.ws.close(4000, "Replaced by new socket");
      } catch {}
      this.sockets.delete(key);
    }
    const reg: RegisteredSocket = {
      key,
      channel,
      sessionId,
      ws,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
    };
    this.sockets.set(key, reg);
    return reg;
  }

  updateActivity(channel: WsChannel, sessionId: string) {
    const rs = this.get(channel, sessionId);
    if (rs) rs.lastActivityAt = Date.now();
  }

  unregister(channel: WsChannel, sessionId: string) {
    const key = this.buildKey(channel, sessionId);
    this.sockets.delete(key);
  }

  close(
    channel: WsChannel,
    sessionId: string,
    code = 1000,
    reason = "Normal Closure",
  ) {
    const rs = this.get(channel, sessionId);
    if (rs) {
      try {
        rs.ws.close(code, reason);
      } catch {}
      this.unregister(channel, sessionId);
    }
  }

  closeAll(code = 1000, reason = "Global shutdown") {
    for (const { ws } of this.sockets.values()) {
      try {
        ws.close(code, reason);
      } catch {}
    }
    this.sockets.clear();
  }

  snapshot() {
    return Array.from(this.sockets.values()).map((s) => ({
      key: s.key,
      channel: s.channel,
      sessionId: s.sessionId,
      state: s.ws.readyState,
      ageMs: Date.now() - s.createdAt,
      idleMs: Date.now() - s.lastActivityAt,
    }));
  }
}

export const wsRegistry = new WsRegistry();
