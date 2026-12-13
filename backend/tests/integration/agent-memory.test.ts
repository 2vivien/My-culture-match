/** #346 — Mémoire agent et snapshots Love en base : appartenance, idempotence, contraintes. */
import { describe, it, expect, beforeAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { db, schema } from '../../src/infrastructure/database';
import {
  appendAgentMessage, createAgentConversation, deleteAgentConversation, getOwnedConversation, listAgentMessages, recentUserTurns,
} from '../../src/modules/agent/agent.repository';
import {
  claimProposedSnapshot, completeSnapshot, createProposedSnapshot, failSnapshot, getOwnedSnapshot, getOwnedSnapshotWithItems, releaseSnapshotClaim,
} from '../../src/modules/love/love.snapshots';

const uniq = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;
async function makeUser(prefix: string): Promise<string> {
  const tag = `${prefix}${uniq()}`;
  const [u] = await db.insert(schema.users).values({ email: `${tag}@example.com`, name: tag, username: tag }).returning({ id: schema.users.id });
  return u!.id;
}

let alice: string; let bob: string; let c1: string; let c2: string;
beforeAll(async () => {
  [alice, bob, c1, c2] = await Promise.all([makeUser('ama'), makeUser('amb'), makeUser('amc'), makeUser('amd')]);
});

const criteria = { genders: ['female'], ageMin: 25, relationshipGoal: 'serious' };

describe('#346 conversations agent', () => {
  it('un autre utilisateur ne voit ni la conversation ni ses messages', async () => {
    const conv = await createAgentConversation(alice, 'love');
    await appendAgentMessage(alice, conv.id, { role: 'user', content: 'une femme sérieuse' });
    expect(await getOwnedConversation(bob, conv.id)).toBeNull();
    await expect(listAgentMessages(bob, conv.id)).rejects.toMatchObject({ status: 404, code: 'AGENT_CONVERSATION_NOT_FOUND' });
    await expect(appendAgentMessage(bob, conv.id, { role: 'user', content: 'intrus' })).rejects.toMatchObject({ status: 404 });
    await expect(deleteAgentConversation(bob, conv.id)).rejects.toMatchObject({ status: 404 });
    expect((await listAgentMessages(alice, conv.id)).map((m) => m.content)).toEqual(['une femme sérieuse']);
  });

  it('un rejeu du même clientMessageId ne crée qu’un message', async () => {
    const conv = await createAgentConversation(alice, 'love');
    const results = await Promise.all(Array.from({ length: 5 }, () =>
      appendAgentMessage(alice, conv.id, { role: 'user', content: 'bonjour', clientMessageId: 'cm-1' })));
    expect(new Set(results.map((r) => r.message.id)).size).toBe(1);
    expect(results.filter((r) => !r.replayed)).toHaveLength(1);
    expect(await listAgentMessages(alice, conv.id)).toHaveLength(1);
  });

  it('recentUserTurns ne renvoie que les tours utilisateur, dans l’ordre', async () => {
    const conv = await createAgentConversation(alice, 'love');
    await appendAgentMessage(alice, conv.id, { role: 'user', content: 'une femme' });
    await appendAgentMessage(alice, conv.id, { role: 'assistant', content: 'Quel âge ?' });
    await appendAgentMessage(alice, conv.id, { role: 'user', content: '30 ans', channel: 'audio_transcript', audio: { durationMs: 1800, mime: 'audio/webm', lang: 'fr', sttStatus: 'ok' } });
    expect(await recentUserTurns(alice, conv.id)).toEqual(['une femme', '30 ans']);
  });

  it('les contraintes refusent une confiance hors [0, 1] et une surface inconnue', async () => {
    const conv = await createAgentConversation(alice, 'love');
    const { message } = await appendAgentMessage(alice, conv.id, { role: 'user', content: 'x' });
    await expect(db.insert(schema.agentSignals).values({
      userId: alice, conversationId: conv.id, sourceMessageId: message.id, feature: 'ageMin', value: 25,
      provenance: 'inference', confidence: '1.5', schemaVersion: 1, extractor: { provider: 'fake', model: 'm', promptVersion: 'v1' },
    })).rejects.toThrow();
    await expect(db.execute(`insert into agent_conversations (id, user_id, surface) values ('x${uniq()}', '${alice}', 'group')` as never)).rejects.toThrow();
  });

  it('supprimer la conversation supprime ses messages et signaux (cascade)', async () => {
    const conv = await createAgentConversation(alice, 'love');
    const { message } = await appendAgentMessage(alice, conv.id, { role: 'user', content: 'x' });
    await db.insert(schema.agentSignals).values({
      userId: alice, conversationId: conv.id, sourceMessageId: message.id, feature: 'ageMin', value: 25,
      provenance: 'explicit', confidence: '0.9', schemaVersion: 1, extractor: { provider: 'fake', model: 'm', promptVersion: 'v1' },
    });
    await deleteAgentConversation(alice, conv.id);
    expect(await db.select().from(schema.agentMessages).where(eq(schema.agentMessages.conversationId, conv.id))).toHaveLength(0);
    expect(await db.select().from(schema.agentSignals).where(eq(schema.agentSignals.conversationId, conv.id))).toHaveLength(0);
  });
});

describe('#346 snapshots du moteur', () => {
  it('enregistre la liste exacte du moteur, dans l’ordre, avec scores et raisons tels quels', async () => {
    const snap = await createProposedSnapshot({ userId: alice, source: 'conversation', criteria, criteriaHash: 'h1' });
    expect(snap.status).toBe('proposed');
    expect(await claimProposedSnapshot(alice, snap.id)).not.toBeNull();
    await completeSnapshot(alice, snap.id, {
      algorithmVersion: 'love-v2', policyVersion: 'love-v2-1', engineParams: { topK: 4 },
      items: [
        { candidateId: c2, scoreRaw: 0.81234, scoreDisplay: 81, confidence: 0.7, reasons: ['valeurs communes'], breakdown: { values: 0.9 } },
        { candidateId: c1, scoreRaw: 0.7, scoreDisplay: 70, confidence: 0.6, reasons: ['même langue'] },
      ],
    });
    const read = await getOwnedSnapshotWithItems(alice, snap.id);
    expect(read?.snapshot).toMatchObject({ status: 'executed', resultCount: 2, algorithmVersion: 'love-v2' });
    expect(read?.items.map((i) => [i.rank, i.candidateId])).toEqual([[1, c2], [2, c1]]);
    expect(read?.items[0]).toMatchObject({ scoreRaw: '0.81234', scoreDisplay: 81, reasons: ['valeurs communes'] });
  });

  it('un résultat vide est un snapshot exécuté avec 0 résultat', async () => {
    const snap = await createProposedSnapshot({ userId: alice, source: 'conversation', criteria, criteriaHash: 'h2' });
    await claimProposedSnapshot(alice, snap.id);
    await completeSnapshot(alice, snap.id, { algorithmVersion: 'love-v2', policyVersion: 'love-v2-1', items: [] });
    const read = await getOwnedSnapshotWithItems(alice, snap.id);
    expect(read?.snapshot).toMatchObject({ status: 'executed', resultCount: 0 });
    expect(read?.items).toEqual([]);
  });

  it('une seule réservation gagne (double clic), et un autre utilisateur ne peut rien réserver', async () => {
    const snap = await createProposedSnapshot({ userId: alice, source: 'conversation', criteria, criteriaHash: 'h3' });
    expect(await claimProposedSnapshot(bob, snap.id)).toBeNull();
    const claims = await Promise.all(Array.from({ length: 5 }, () => claimProposedSnapshot(alice, snap.id)));
    expect(claims.filter(Boolean)).toHaveLength(1);
    await releaseSnapshotClaim(alice, snap.id);
    expect((await getOwnedSnapshot(alice, snap.id))?.status).toBe('proposed');
  });

  it('une proposition expirée ne peut plus être exécutée', async () => {
    const past = new Date(Date.now() - 60 * 60 * 1000);
    const snap = await createProposedSnapshot({ userId: alice, source: 'conversation', criteria, criteriaHash: 'h4', now: past });
    expect(await claimProposedSnapshot(alice, snap.id)).toBeNull();
  });

  it('panne : snapshot failed sans item ; lecture refusée à un autre utilisateur', async () => {
    const snap = await createProposedSnapshot({ userId: alice, source: 'conversation', criteria, criteriaHash: 'h5' });
    await claimProposedSnapshot(alice, snap.id);
    await failSnapshot(alice, snap.id, 'LOVE_ENGINE_UNAVAILABLE');
    expect((await getOwnedSnapshotWithItems(alice, snap.id))).toMatchObject({ snapshot: { status: 'failed', errorCode: 'LOVE_ENGINE_UNAVAILABLE' }, items: [] });
    expect(await getOwnedSnapshotWithItems(bob, snap.id)).toBeNull();
  });

  it('la base refuse un snapshot exécuté sans version de moteur et un candidat en double', async () => {
    const snap = await createProposedSnapshot({ userId: alice, source: 'conversation', criteria, criteriaHash: 'h6' });
    await expect(db.update(schema.matchingSnapshots).set({ status: 'executed' }).where(eq(schema.matchingSnapshots.id, snap.id))).rejects.toThrow();
    await claimProposedSnapshot(alice, snap.id);
    await expect(completeSnapshot(alice, snap.id, {
      algorithmVersion: 'love-v2', policyVersion: 'p', items: [{ candidateId: c1, reasons: [] }, { candidateId: c1, reasons: [] }],
    })).rejects.toThrow();
    expect((await getOwnedSnapshotWithItems(alice, snap.id))?.items).toEqual([]);
  });
});
