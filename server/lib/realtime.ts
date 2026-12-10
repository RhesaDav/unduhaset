import type { Response } from 'express';

/**
 * In-memory realtime hub backed by Server-Sent Events.
 *
 * The hub is intentionally tiny: callers only publish events, they never need
 * to know which sockets exist. Delivery is best-effort; the database remains
 * the source of truth and clients refetch when they reconnect. Swapping this
 * for Redis pub/sub later only requires reimplementing the publish helpers.
 *
 * The deployment runs a single PM2 fork (`instances: 1`), so in-process state
 * is safe today. Scaling horizontally requires a shared adapter.
 */

interface RealtimeClient {
  id: number;
  userId: string;
  isAdmin: boolean;
  res: Response;
}

const clients = new Set<RealtimeClient>();
let nextClientId = 1;

function write(client: RealtimeClient, event: string, data: unknown): void {
  try {
    client.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    clients.delete(client);
  }
}

export function registerClient(userId: string, isAdmin: boolean, res: Response): () => void {
  const client: RealtimeClient = { id: nextClientId++, userId, isAdmin, res };
  clients.add(client);
  return () => {
    clients.delete(client);
  };
}

export function sendToUser(userId: string, event: string, data: unknown): void {
  for (const client of clients) {
    if (client.userId === userId) write(client, event, data);
  }
}

export function sendToAdmins(event: string, data: unknown): void {
  for (const client of clients) {
    if (client.isAdmin) write(client, event, data);
  }
}

export function sendToUserAndAdmins(userId: string, event: string, data: unknown): void {
  for (const client of clients) {
    if (client.isAdmin || client.userId === userId) write(client, event, data);
  }
}

export function connectionCount(): number {
  return clients.size;
}

/**
 * End every open SSE stream. Called during shutdown: server.close() waits for
 * all connections to finish, and SSE streams never end on their own, so without
 * this the process would only stop when PM2 SIGKILLs it past kill_timeout.
 */
export function closeAllClients(): void {
  for (const client of clients) {
    try {
      client.res.end();
    } catch {
      // Socket already gone; nothing left to clean up.
    }
  }
  clients.clear();
}
