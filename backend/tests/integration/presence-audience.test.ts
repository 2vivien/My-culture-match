import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import { redis } from '../../src/infrastructure/redis';
import { db, schema } from '../../src/infrastructure/database';
import { initSocketServer, getIO } from '../../src/infrastructure/websocket';
import { createSession } from '../../src/modules/auth/session.service';

/**
 * #172 — la présence n'est plus diffusée à tous les sockets : seulement aux interlocuteurs, hors blocages,
 * et « hors ligne » seulement quand le dernier onglet se ferme. Vrai serveur socket.io + Redis + Postgres.
 */
const unique = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;
let http: HttpServer;
let url = '';
const sockets: Socket[] = [];

async function createUser(prefix: string): Promise<{ id: string; token: string }> {
  const tag = `${prefix}${unique()}`;
  const [user] = await db.insert(schema.users).values({ email: `${tag}@example.com`, name: tag, username: tag }).returning({ id: schema.users.id });
  return { id: user!.id, token: await createSession(user!.id) };
}

async function linkConversation(a: string, b: string): Promise<void> {
  const [conv] = await db.insert(schema.conversations).values({ createdById: a }).returning({ id: schema.conversations.id });
  await db.insert(schema.conversationParticipants).values([{ conversationId: conv!.id, userId: a }, { conversationId: conv!.id, userId: b }]);
}

function open(token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = connect(url, { auth: { token }, transports: ['websocket'], forceNew: true, reconnection: false });
    sockets.push(s);
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

/** Collecte les événements de présence reçus par un socket. */
function recorder(s: Socket): Array<{ event: string; userId: string }> {
  const seen: Array<{ event: string; userId: string }> = [];
  s.on('presence:online', (p: { userId: string }) => seen.push({ event: 'online', userId: p.userId }));
  s.on('presence:offline', (p: { userId: string }) => seen.push({ event: 'offline', userId: p.userId }));
  return seen;
}

const settle = () => new Promise((r) => setTimeout(r, 400));

beforeAll(async () => {
  http = createServer();
  initSocketServer(http, redis);
  await new Promise<void>((r) => http.listen(0, r));
  url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

afterAll(async () => {
  for (const s of sockets) s.disconnect();
  await new Promise<void>((r) => getIO()?.close(() => r()) ?? r());
});

describe('#172 — présence ciblée', () => {
  it('seuls les interlocuteurs non bloqués sont prévenus ; « hors ligne » au dernier onglet fermé', async () => {
    const alice = await createUser('alice');
    const bob = await createUser('bob'); // interlocuteur
    const carol = await createUser('carol'); // inconnue
    const dan = await createUser('dan'); // interlocuteur qui a bloqué Alice
    await linkConversation(alice.id, bob.id);
    await linkConversation(alice.id, dan.id);
    await db.insert(schema.blocks).values({ blockerId: dan.id, blockedId: alice.id });

    const bobSeen = recorder(await open(bob.token));
    const carolSeen = recorder(await open(carol.token));
    const danSeen = recorder(await open(dan.token));

    const tab1 = await open(alice.token);
    await settle();
    expect(bobSeen).toEqual([{ event: 'online', userId: alice.id }]);
    expect(carolSeen).toEqual([]);
    expect(danSeen).toEqual([]);

    // Deuxième onglet : pas de nouvelle annonce ; fermer le premier ne la fait pas passer hors ligne.
    const tab2 = await open(alice.token);
    await settle();
    tab1.disconnect();
    await settle();
    expect(bobSeen).toEqual([{ event: 'online', userId: alice.id }]);

    tab2.disconnect();
    await settle();
    expect(bobSeen).toEqual([{ event: 'online', userId: alice.id }, { event: 'offline', userId: alice.id }]);
    expect(carolSeen).toEqual([]);
    expect(danSeen).toEqual([]);
  });
});
